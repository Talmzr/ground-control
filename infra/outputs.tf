output "game_url" {
  description = "Open this on the big screen; phones join via the QR it shows."
  value       = "https://${azurerm_container_app.game.ingress[0].fqdn}"
}
output "resource_group" { value = azurerm_resource_group.rg.name }
output "acr_name" { value = azurerm_container_registry.acr.name }
output "function_app" { value = azurerm_function_app_flex_consumption.fn.name }
output "container_app" { value = azurerm_container_app.game.name }
