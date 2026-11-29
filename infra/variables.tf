variable "subscription_id" {
  description = "The host's Azure for Students subscription: az account show --query id -o tsv"
  type        = string
}

variable "location" {
  description = "Region. Student subscriptions only allow a few (see README: 'Pick a region'). Ours allows francecentral (used since 29 Nov: closest to Spain)."
  type        = string
  default     = "francecentral"
}

variable "resource_group" {
  description = "A NEW resource group that holds everything of ours and nothing else; destroy deletes it."
  type        = string
  default     = "ground-control-rg"
}

variable "budget_email" {
  description = "Who gets the budget alerts at 25/50/75 %."
  type        = string
}

variable "budget_amount" {
  description = "Monthly budget on the resource group, in the subscription's billing currency."
  type        = number
  default     = 80
}

variable "host_key" {
  description = "Password for the host page. Pass it as TF_VAR_host_key; never write it into a file in the repo."
  type        = string
  sensitive   = true
  validation {
    condition     = length(var.host_key) >= 8
    error_message = "host_key must be at least 8 characters."
  }
}

variable "image_tag" {
  description = "Tag of game-server in our registry. up.sh makes a new one per build and passes it; no default, so a plain apply cannot point the app at an image that does not exist."
  type        = string
}

variable "budget_enabled" {
  description = "Create the resource-group budget. Set false if the subscription refuses it (Azure for Students is listed as not supported by Cost Management)."
  type        = bool
  default     = true
}

variable "min_replicas" {
  description = "0 = the game server sleeps when nobody is connected (default, costs nothing). Set 1 for rehearsals and the demo (no cold start)."
  type        = number
  default     = 0
  validation {
    condition     = contains([0, 1], var.min_replicas)
    error_message = "min_replicas is 0 or 1 (max is 1, see main.tf)."
  }
}
