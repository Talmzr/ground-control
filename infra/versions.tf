terraform {
  required_version = ">= 1.9"
  required_providers {
    azurerm = { source = "hashicorp/azurerm", version = "~> 4.81" }
  }
}

provider "azurerm" {
  subscription_id = var.subscription_id
  # The storage accounts refuse keys (shared_access_key_enabled = false), so Terraform talks to them with Entra ID.
  storage_use_azuread = true
  # Register only what we use. Microsoft.App, DocumentDB, OperationalInsights, EventGrid and Insights were
  # NotRegistered on the student subscription (27 Nov 2026); Terraform registers them on the first apply.
  resource_provider_registrations = "none"
  resource_providers_to_register = [
    "Microsoft.App", "Microsoft.ContainerRegistry", "Microsoft.DocumentDB", "Microsoft.EventGrid",
    "Microsoft.Insights", "Microsoft.ManagedIdentity", "Microsoft.OperationalInsights", "Microsoft.Storage", "Microsoft.Web",
  ]
  features {
    log_analytics_workspace {
      permanently_delete_on_destroy = true # so the next deploy can reuse the name at once
    }
  }
}
