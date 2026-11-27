# Ground Control on Azure. Architecture: docs/PLAN.md §3; how to run this: infra/README.md; cost: docs/COST.md.
# Everything lives in ONE new resource group, so `terraform destroy` takes it all back to nothing.

data "azurerm_client_config" "me" {}

locals {
  tags = { project = "ground-control" }
  # Names that must be unique across Azure get a short suffix derived from the subscription, so a re-deploy keeps them.
  suffix = substr(sha1("${var.subscription_id}/${var.resource_group}"), 0, 6)
  db     = "groundcontrol"
}

resource "azurerm_resource_group" "rg" {
  name     = var.resource_group
  location = var.location
  tags     = local.tags
}

# ---------- Budget: warns by email, it does not stop anything (the stop is scale-to-zero + destroy) ----------
resource "azurerm_consumption_budget_resource_group" "budget" {
  name              = "ground-control-budget"
  resource_group_id = azurerm_resource_group.rg.id
  amount            = var.budget_amount
  time_grain        = "Monthly"
  time_period {
    start_date = formatdate("YYYY-MM-01'T'00:00:00Z", timestamp()) # must be the 1st of a month
  }
  dynamic "notification" {
    for_each = [25, 50, 75]
    content {
      operator       = "GreaterThanOrEqualTo"
      threshold      = notification.value
      threshold_type = "Actual"
      contact_emails = [var.budget_email]
    }
  }
  lifecycle {
    ignore_changes = [time_period] # timestamp() changes every run; the start date only matters once
  }
}

# ---------- Logs ----------
resource "azurerm_log_analytics_workspace" "logs" {
  name                = "gc-logs-${local.suffix}"
  location            = var.location
  resource_group_name = azurerm_resource_group.rg.name
  sku                 = "PerGB2018"
  retention_in_days   = 30
  daily_quota_gb      = 0.1 # hard daily cap on ingestion: logs can never become the big bill
  tags                = local.tags
}

resource "azurerm_application_insights" "fn" {
  name                         = "gc-fn-insights-${local.suffix}"
  location                     = var.location
  resource_group_name          = azurerm_resource_group.rg.name
  workspace_id                 = azurerm_log_analytics_workspace.logs.id # data lands in the capped workspace
  application_type             = "Node.JS"
  local_authentication_enabled = false # only Entra ID (the function app's identity) may send telemetry
  tags                         = local.tags
}

# ---------- Registry ----------
resource "azurerm_container_registry" "acr" {
  name                = "gcacr${local.suffix}"
  location            = var.location
  resource_group_name = azurerm_resource_group.rg.name
  sku                 = "Basic"
  admin_enabled       = false # pulls use the game server's managed identity, never a password
  tags                = local.tags
}

# ---------- Data storage: selfies + queues. No keys: Entra ID only ----------
resource "azurerm_storage_account" "data" {
  name                            = "gcdata${local.suffix}"
  location                        = var.location
  resource_group_name             = azurerm_resource_group.rg.name
  account_tier                    = "Standard"
  account_replication_type        = "LRS" # selfies live for one session; losing them costs a retake, not data
  min_tls_version                 = "TLS1_2"
  allow_nested_items_to_be_public = false
  shared_access_key_enabled       = false
  default_to_oauth_authentication = true
  tags                            = local.tags
}

resource "azurerm_storage_container" "selfies" {
  name               = "selfies"
  storage_account_id = azurerm_storage_account.data.id
}

resource "azurerm_storage_queue" "q" {
  # director-events: director -> game server · mission-ended: game server -> debrief
  # selfie-uploaded: Event Grid (blob created) -> avatar · avatar-ready: avatar -> game server
  # *-poison: where a message lands after 5 failed tries (host.json maxDequeueCount)
  for_each           = toset(["director-events", "mission-ended", "mission-ended-poison", "selfie-uploaded", "selfie-uploaded-poison", "avatar-ready"])
  name               = each.key
  storage_account_id = azurerm_storage_account.data.id
}

# Selfies are deleted a day after upload (docs/PLAN.md §10), even if nobody runs the cleanup by hand.
resource "azurerm_storage_management_policy" "selfies" {
  storage_account_id = azurerm_storage_account.data.id
  rule {
    name    = "delete-selfies-after-1-day"
    enabled = true
    filters {
      blob_types   = ["blockBlob"]
      prefix_match = ["selfies/"]
    }
    actions {
      base_blob {
        delete_after_days_since_creation_greater_than = 1
      }
    }
  }
}

# ---------- Cosmos DB, serverless: pay per request, nothing when idle ----------
resource "azurerm_cosmosdb_account" "db" {
  name                         = "gc-cosmos-${local.suffix}"
  location                     = var.location
  resource_group_name          = azurerm_resource_group.rg.name
  offer_type                   = "Standard"
  kind                         = "GlobalDocumentDB"
  local_authentication_enabled = false # no account keys: every caller is a managed identity with a data role
  capabilities {
    name = "EnableServerless"
  }
  consistency_policy {
    consistency_level = "Session"
  }
  geo_location {
    location          = var.location
    failover_priority = 0
    zone_redundant    = false # one region, no zones: see docs/COST.md "Redundancy"
  }
  tags = local.tags
}

resource "azurerm_cosmosdb_sql_database" "db" {
  name                = local.db
  account_name        = azurerm_cosmosdb_account.db.name
  resource_group_name = azurerm_resource_group.rg.name
}

resource "azurerm_cosmosdb_sql_container" "missions" {
  # One document per finished mission (id = missionId) plus the "live" summary the director reads.
  name                = "missions"
  account_name        = azurerm_cosmosdb_account.db.name
  resource_group_name = azurerm_resource_group.rg.name
  database_name       = azurerm_cosmosdb_sql_database.db.name
  partition_key_paths = ["/id"]
}

resource "azurerm_cosmosdb_sql_container" "players" {
  # One document per player per mission: face, stats, awards (the hall of fame).
  name                = "players"
  account_name        = azurerm_cosmosdb_account.db.name
  resource_group_name = azurerm_resource_group.rg.name
  database_name       = azurerm_cosmosdb_sql_database.db.name
  partition_key_paths = ["/missionId"]
}

# ---------- Identities: one per component, each with only its own roles ----------
resource "azurerm_user_assigned_identity" "id" {
  for_each            = toset(["game", "avatar", "director", "debrief"])
  name                = "gc-${each.key}-id"
  location            = var.location
  resource_group_name = azurerm_resource_group.rg.name
  tags                = local.tags
}

locals {
  q = { for k, v in azurerm_storage_queue.q : k => v.resource_manager_id }
  roles = {
    game_pull      = ["game", "AcrPull", azurerm_container_registry.acr.id]
    game_selfies   = ["game", "Storage Blob Data Contributor", azurerm_storage_container.selfies.id] # write raw/, read face/
    game_director  = ["game", "Storage Queue Data Message Processor", local.q["director-events"]]
    game_avatar    = ["game", "Storage Queue Data Message Processor", local.q["avatar-ready"]]
    game_ended     = ["game", "Storage Queue Data Message Sender", local.q["mission-ended"]]
    avatar_selfies = ["avatar", "Storage Blob Data Contributor", azurerm_storage_container.selfies.id] # read raw/, write face/
    avatar_in      = ["avatar", "Storage Queue Data Contributor", local.q["selfie-uploaded"]]
    avatar_poison  = ["avatar", "Storage Queue Data Contributor", local.q["selfie-uploaded-poison"]]
    avatar_out     = ["avatar", "Storage Queue Data Message Sender", local.q["avatar-ready"]]
    director_out   = ["director", "Storage Queue Data Message Sender", local.q["director-events"]]
    debrief_in     = ["debrief", "Storage Queue Data Contributor", local.q["mission-ended"]]
    debrief_poison = ["debrief", "Storage Queue Data Contributor", local.q["mission-ended-poison"]]
  }
}

resource "azurerm_role_assignment" "r" {
  for_each             = local.roles
  principal_id         = azurerm_user_assigned_identity.id[each.value[0]].principal_id
  principal_type       = "ServicePrincipal"
  role_definition_name = each.value[1]
  scope                = each.value[2]
}

# Cosmos data roles are Cosmos' own (not Azure RBAC). 001 = Built-in Data Reader, 002 = Built-in Data Contributor.
# Cosmos accepts one role-assignment operation at a time, so these are chained instead of created in parallel.
locals {
  cosmos_reader      = "${azurerm_cosmosdb_account.db.id}/sqlRoleDefinitions/00000000-0000-0000-0000-000000000001"
  cosmos_contributor = "${azurerm_cosmosdb_account.db.id}/sqlRoleDefinitions/00000000-0000-0000-0000-000000000002"
  coll               = "${azurerm_cosmosdb_account.db.id}/dbs/${local.db}/colls"
}

resource "azurerm_cosmosdb_sql_role_assignment" "game" {
  account_name        = azurerm_cosmosdb_account.db.name
  resource_group_name = azurerm_resource_group.rg.name
  principal_id        = azurerm_user_assigned_identity.id["game"].principal_id
  role_definition_id  = local.cosmos_contributor
  scope               = "${local.coll}/missions" # writes the live summary
  depends_on          = [azurerm_cosmosdb_sql_container.missions, azurerm_cosmosdb_sql_container.players]
}

resource "azurerm_cosmosdb_sql_role_assignment" "director" {
  account_name        = azurerm_cosmosdb_account.db.name
  resource_group_name = azurerm_resource_group.rg.name
  principal_id        = azurerm_user_assigned_identity.id["director"].principal_id
  role_definition_id  = local.cosmos_reader
  scope               = "${local.coll}/missions" # reads the live summary, writes nothing
  depends_on          = [azurerm_cosmosdb_sql_role_assignment.game]
}

resource "azurerm_cosmosdb_sql_role_assignment" "avatar" {
  account_name        = azurerm_cosmosdb_account.db.name
  resource_group_name = azurerm_resource_group.rg.name
  principal_id        = azurerm_user_assigned_identity.id["avatar"].principal_id
  role_definition_id  = local.cosmos_contributor
  scope               = "${local.coll}/players"
  depends_on          = [azurerm_cosmosdb_sql_role_assignment.director]
}

resource "azurerm_cosmosdb_sql_role_assignment" "debrief_missions" {
  account_name        = azurerm_cosmosdb_account.db.name
  resource_group_name = azurerm_resource_group.rg.name
  principal_id        = azurerm_user_assigned_identity.id["debrief"].principal_id
  role_definition_id  = local.cosmos_contributor
  scope               = "${local.coll}/missions"
  depends_on          = [azurerm_cosmosdb_sql_role_assignment.avatar]
}

resource "azurerm_cosmosdb_sql_role_assignment" "debrief_players" {
  account_name        = azurerm_cosmosdb_account.db.name
  resource_group_name = azurerm_resource_group.rg.name
  principal_id        = azurerm_user_assigned_identity.id["debrief"].principal_id
  role_definition_id  = local.cosmos_contributor
  scope               = "${local.coll}/players"
  depends_on          = [azurerm_cosmosdb_sql_role_assignment.debrief_missions]
}

# ---------- Game server: Container Apps, Consumption only (no workload_profile block = no Dedicated plan fee) ----------
resource "azurerm_container_app_environment" "env" {
  name                       = "gc-env"
  location                   = var.location
  resource_group_name        = azurerm_resource_group.rg.name
  log_analytics_workspace_id = azurerm_log_analytics_workspace.logs.id
  logs_destination           = "log-analytics"
  tags                       = local.tags
}

resource "azurerm_container_app" "game" {
  name                         = "game-server"
  container_app_environment_id = azurerm_container_app_environment.env.id
  resource_group_name          = azurerm_resource_group.rg.name
  revision_mode                = "Single"
  tags                         = local.tags

  identity {
    type         = "UserAssigned"
    identity_ids = [azurerm_user_assigned_identity.id["game"].id]
  }
  registry {
    server   = azurerm_container_registry.acr.login_server
    identity = azurerm_user_assigned_identity.id["game"].id # AcrPull, no registry password
  }
  secret {
    name  = "host-key"
    value = var.host_key
  }
  ingress {
    external_enabled = true
    target_port      = 8080
    transport        = "auto" # HTTP/1.1 upgrade, so WebSockets work on the same port
    traffic_weight {
      latest_revision = true
      percentage      = 100
    }
  }
  template {
    min_replicas = var.min_replicas
    # The live game is in this one process's memory, so a second replica would run a second, separate game.
    # Scaling out needs the state moved out first (Redis / Web PubSub): see README "Scale".
    max_replicas = 1
    container {
      name   = "game-server"
      image  = "${azurerm_container_registry.acr.login_server}/game-server:${var.image_tag}"
      cpu    = 1
      memory = "2Gi"
      env {
        name        = "HOST_KEY"
        secret_name = "host-key"
      }
      env {
        name  = "AZURE_CLIENT_ID" # tells DefaultAzureCredential which managed identity to use
        value = azurerm_user_assigned_identity.id["game"].client_id
      }
      env {
        name  = "STORAGE_ACCOUNT_NAME"
        value = azurerm_storage_account.data.name
      }
      env {
        name  = "COSMOS_ENDPOINT"
        value = azurerm_cosmosdb_account.db.endpoint
      }
      liveness_probe {
        transport = "HTTP"
        path      = "/healthz"
        port      = 8080
      }
    }
  }
  depends_on = [azurerm_role_assignment.r["game_pull"]] # the first revision must be allowed to pull its image
}

# ---------- Functions: Flex Consumption (why: README "Function plan") ----------
resource "azurerm_storage_account" "fn" {
  # The Functions host's own storage (locks, timer schedule, deployment package). Kept apart from the data
  # account so the host's broad roles never reach the selfies.
  name                            = "gcfn${local.suffix}"
  location                        = var.location
  resource_group_name             = azurerm_resource_group.rg.name
  account_tier                    = "Standard"
  account_replication_type        = "LRS"
  min_tls_version                 = "TLS1_2"
  allow_nested_items_to_be_public = false
  shared_access_key_enabled       = false
  default_to_oauth_authentication = true
  tags                            = local.tags
}

resource "azurerm_storage_container" "deploy" {
  name               = "deployment"
  storage_account_id = azurerm_storage_account.fn.id
}

resource "azurerm_service_plan" "fn" {
  name                = "gc-fn-plan"
  location            = var.location
  resource_group_name = azurerm_resource_group.rg.name
  os_type             = "Linux"
  sku_name            = "FC1"
  tags                = local.tags
}

locals {
  # One connection prefix per function, each bound to that function's own identity.
  # The bindings read <Prefix>__queueServiceUri / __accountEndpoint; the code reads __blobServiceUri.
  fn_connections = merge([
    for f in ["avatar", "director", "debrief"] : {
      "${title(f)}__credential"      = "managedidentity"
      "${title(f)}__clientId"        = azurerm_user_assigned_identity.id[f].client_id
      "${title(f)}__queueServiceUri" = azurerm_storage_account.data.primary_queue_endpoint
      "${title(f)}__blobServiceUri"  = azurerm_storage_account.data.primary_blob_endpoint
      "${title(f)}__accountEndpoint" = azurerm_cosmosdb_account.db.endpoint
    }
  ]...)
}

resource "azurerm_function_app_flex_consumption" "fn" {
  name                        = "gc-functions-${local.suffix}"
  location                    = var.location
  resource_group_name         = azurerm_resource_group.rg.name
  service_plan_id             = azurerm_service_plan.fn.id
  runtime_name                = "node"
  runtime_version             = "24" # Flex default for Node in germanywestcentral (az functionapp list-flexconsumption-runtimes)
  instance_memory_in_mb       = 512  # smallest size; image work on a 256 px face needs far less
  maximum_instance_count      = 10   # 10 x 0.25 cores, well inside the student quota of 15 cores
  storage_container_type      = "blobContainer"
  storage_container_endpoint  = "${azurerm_storage_account.fn.primary_blob_endpoint}${azurerm_storage_container.deploy.name}"
  storage_authentication_type = "SystemAssignedIdentity"
  https_only                  = true
  tags                        = local.tags

  identity {
    type         = "SystemAssigned, UserAssigned"
    identity_ids = [for f in ["avatar", "director", "debrief"] : azurerm_user_assigned_identity.id[f].id]
  }
  site_config {
    application_insights_connection_string = azurerm_application_insights.fn.connection_string
  }
  app_settings = merge(local.fn_connections, {
    "AzureWebJobsStorage__accountName"          = azurerm_storage_account.fn.name # host storage via the system identity
    "APPLICATIONINSIGHTS_AUTHENTICATION_STRING" = "Authorization=AAD"             # telemetry via the system identity
  })
}

# The host's system identity: its own storage account and telemetry, nothing else.
resource "azurerm_role_assignment" "host" {
  for_each = {
    blob  = ["Storage Blob Data Owner", azurerm_storage_account.fn.id]
    queue = ["Storage Queue Data Contributor", azurerm_storage_account.fn.id]
    logs  = ["Monitoring Metrics Publisher", azurerm_application_insights.fn.id]
  }
  principal_id         = azurerm_function_app_flex_consumption.fn.identity[0].principal_id
  principal_type       = "ServicePrincipal"
  role_definition_name = each.value[0]
  scope                = each.value[1]
}

# ---------- Blob created -> Event Grid -> queue selfie-uploaded -> avatar ----------
# Flex Consumption has no polling blob trigger; Event Grid delivers "blob created" to a queue, which needs
# no function key and gives the same retry -> poison handling as the other queues (README "Avatar trigger").
resource "azurerm_eventgrid_system_topic" "data" {
  name                   = "gc-data-events"
  location               = var.location
  resource_group_name    = azurerm_resource_group.rg.name
  source_arm_resource_id = azurerm_storage_account.data.id
  topic_type             = "Microsoft.Storage.StorageAccounts"
  identity {
    type = "SystemAssigned"
  }
  tags = local.tags
}

resource "azurerm_role_assignment" "eventgrid" {
  principal_id         = azurerm_eventgrid_system_topic.data.identity[0].principal_id
  principal_type       = "ServicePrincipal"
  role_definition_name = "Storage Queue Data Message Sender"
  scope                = local.q["selfie-uploaded"]
}

resource "azurerm_eventgrid_system_topic_event_subscription" "selfie" {
  name                 = "selfie-uploaded"
  system_topic         = azurerm_eventgrid_system_topic.data.name
  resource_group_name  = azurerm_resource_group.rg.name
  included_event_types = ["Microsoft.Storage.BlobCreated"]
  subject_filter {
    subject_begins_with = "/blobServices/default/containers/selfies/blobs/raw/"
    subject_ends_with   = ".jpg"
  }
  storage_queue_endpoint {
    storage_account_id                    = azurerm_storage_account.data.id
    queue_name                            = azurerm_storage_queue.q["selfie-uploaded"].name
    queue_message_time_to_live_in_seconds = 3600
  }
  delivery_identity {
    type = "SystemAssigned"
  }
  retry_policy {
    max_delivery_attempts = 10
    event_time_to_live    = 60 # minutes; a selfie older than that is useless for the game
  }
  depends_on = [azurerm_role_assignment.eventgrid]
}
