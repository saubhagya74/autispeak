#!/usr/bin/env bash
# Reproducible Azure provisioning for AutiSpeak (what was run to create the live environment).
# CarCam lives on the same VM (CARCAM-RG/carcam-vm) - this script only ADDS resources and never
# touches carsrv, its IP, or ports 80/443/9001 on the primary address.
set -euo pipefail

RG=${RG:-autispeak-rg}
LOC=${LOC:-centralindia}          # monitoring, key vault, networking
AI_LOC=${AI_LOC:-swedencentral}   # Foundry (gpt-4.1-mini GlobalStandard is not offered in centralindia)
AI=${AI:?set AI=<foundry account name>}
KV=${KV:?set KV=<key vault name>}
VM_RG=CARCAM-RG; VM=carcam-vm; NIC=carcam-vmVMNic; VNET=carcam-vmVNET; SUBNET=carcam-vmSubnet
EMAIL=${EMAIL:?set EMAIL to the alert recipient}

az group create -n $RG -l $LOC --tags app=autispeak -o none

# --- Azure AI Foundry: account + project + model (TPM capped = hard cost limit) -------------
az cognitiveservices account create -g $RG -n $AI -l $AI_LOC --kind AIServices --sku S0 \
  --custom-domain $AI --allow-project-management --assign-identity --yes -o none
az cognitiveservices account project create -g $RG -n $AI --project-name autispeak -l $AI_LOC -o none
az cognitiveservices account deployment create -g $RG -n $AI --deployment-name gpt-4.1-mini \
  --model-name gpt-4.1-mini --model-version 2025-04-14 --model-format OpenAI \
  --sku-name GlobalStandard --sku-capacity 20 -o none            # 20K tokens/min ceiling
# Agent: see infra/create-agent.sh (instructions in agent-instructions.md, schema in agent-definition.json)

# --- Monitoring -----------------------------------------------------------------------------
az monitor log-analytics workspace create -g $RG -n autispeak-logs -l $LOC --retention-time 30 -o none
WS=$(az monitor log-analytics workspace show -g $RG -n autispeak-logs --query id -o tsv)
az monitor app-insights component create -g $RG -a autispeak-insights -l $LOC --workspace $WS --kind web -o none
AIC=$(az monitor app-insights component show -g $RG -a autispeak-insights --query id -o tsv)
az monitor app-insights web-test create -g $RG -n autispeak-health -l $LOC --web-test-kind standard \
  --defined-web-test-name autispeak-health --enabled true --frequency 300 --timeout 30 --retry-enabled true \
  --locations Id=apac-sg-sin-azr --locations Id=apac-hk-hkn-azr --locations Id=emea-se-sto-edge \
  --request-url https://autispeak-np.$LOC.cloudapp.azure.com/api/health --http-verb GET \
  --expected-status-code 200 --tags "hidden-link:$AIC=Resource" -o none
az monitor action-group create -g $RG -n autispeak-owner --short-name autispeak --action email owner $EMAIL -o none
az monitor metrics alert create -g $RG -n autispeak-down --scopes $AIC \
  --condition "avg availabilityResults/availabilityPercentage < 90" --window-size 15m \
  --evaluation-frequency 5m --action autispeak-owner -o none

# --- Budget ---------------------------------------------------------------------------------
az consumption budget create-with-rg -g $RG --budget-name autispeak-monthly --amount 20 --category Cost \
  --time-grain Monthly --time-period start-date=2026-11-01T00:00:00Z end-date=2028-11-01T00:00:00Z \
  --notifications "{\"Actual_80\":{\"enabled\":true,\"operator\":\"GreaterThan\",\"threshold\":80,\"contact-emails\":[\"$EMAIL\"]},\"Actual_100\":{\"enabled\":true,\"operator\":\"GreaterThan\",\"threshold\":100,\"contact-emails\":[\"$EMAIL\"]}}" -o none

# --- Key Vault (public access is forced off by policy -> private endpoint into the VM VNet) --
az keyvault create -g $RG -n $KV -l $LOC --enable-rbac-authorization true -o none
KVID=$(az keyvault show -n $KV --query id -o tsv)
VNETID=$(az network vnet show -g $VM_RG -n $VNET --query id -o tsv)
az network private-endpoint create -g $RG -n autispeak-kv-pe -l $LOC --subnet $VNETID/subnets/$SUBNET \
  --private-connection-resource-id $KVID --group-id vault --connection-name kv -o none
az network private-dns zone create -g $RG -n privatelink.vaultcore.azure.net -o none
az network private-dns link vnet create -g $RG -z privatelink.vaultcore.azure.net -n carcam-vnet-link -v $VNETID -e false -o none
az network private-endpoint dns-zone-group create -g $RG --endpoint-name autispeak-kv-pe -n default \
  --private-dns-zone privatelink.vaultcore.azure.net --zone-name vault -o none
# Secrets jwt-secret + appinsights-connection were written from inside the VM (managed identity).

# --- VM identity + RBAC (no API keys anywhere) ----------------------------------------------
PID=$(az vm identity assign -g $VM_RG -n $VM --query systemAssignedIdentity -o tsv)
AIID=$(az cognitiveservices account show -g $RG -n $AI --query id -o tsv)
for role in "Foundry User" "Cognitive Services Speech User"; do
  az role assignment create --assignee-object-id $PID --assignee-principal-type ServicePrincipal --role "$role" --scope $AIID -o none
done
az role assignment create --assignee-object-id $PID --assignee-principal-type ServicePrincipal --role "Key Vault Secrets User" --scope $KVID -o none

# --- Dedicated public IP + DNS for AutiSpeak on the shared VM --------------------------------
az network public-ip create -g $VM_RG -n autispeak-pip -l $LOC --sku Standard --allocation-method Static --dns-name autispeak-np -o none
az network nic ip-config create -g $VM_RG --nic-name $NIC -n autispeak-ipconfig --private-ip-address 10.0.0.10 --public-ip-address autispeak-pip -o none
# On the VM: backend/deploy/autispeak-net.sh adds 10.0.0.10 and redirects 80/443 -> Caddy 8080/8443.
