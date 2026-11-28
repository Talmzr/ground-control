// One Blob container client per function, signed in as that function's own user-assigned identity.
// Settings come from Terraform: <Prefix>__blobServiceUri and <Prefix>__clientId (infra/main.tf, fn_connections).
import { BlobServiceClient } from "@azure/storage-blob";
import { ManagedIdentityCredential } from "@azure/identity";

const clients = new Map();

/** container("Avatar", "selfies") -> ContainerClient, created once per instance. */
export function container(prefix, name, env = process.env) {
  const key = `${prefix}/${name}`;
  if (!clients.has(key)) {
    const credential = new ManagedIdentityCredential({ clientId: env[`${prefix}__clientId`] });
    clients.set(key, new BlobServiceClient(env[`${prefix}__blobServiceUri`], credential).getContainerClient(name));
  }
  return clients.get(key);
}
