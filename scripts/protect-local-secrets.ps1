param([Parameter(Mandatory=$true)][string[]]$Paths)

$ErrorActionPreference = 'Stop'
$workspace = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$identity = [System.Security.Principal.WindowsIdentity]::GetCurrent().User
$workspaceOwner = (Get-Acl -LiteralPath $workspace).GetOwner([System.Security.Principal.SecurityIdentifier])
foreach ($path in $Paths) {
    $target = (Resolve-Path -LiteralPath $path).Path
    if (!$target.StartsWith($workspace + '\', [StringComparison]::OrdinalIgnoreCase)) {
        throw 'Credential file must be inside the workspace.'
    }
    $acl = Get-Acl -LiteralPath $target
    $owner = $acl.GetOwner([System.Security.Principal.SecurityIdentifier])
    $allowed = @($owner.Value, $workspaceOwner.Value, $identity.Value, 'S-1-5-18', 'S-1-5-32-544') | Select-Object -Unique
    $acl.SetAccessRuleProtection($true, $false)
    foreach ($rule in @($acl.Access)) { $acl.RemoveAccessRuleAll($rule) }
    foreach ($sid in $allowed) {
        $principal = [System.Security.Principal.SecurityIdentifier]::new($sid)
        $rule = [System.Security.AccessControl.FileSystemAccessRule]::new($principal, 'FullControl', 'Allow')
        $acl.AddAccessRule($rule)
    }
    Set-Acl -LiteralPath $target -AclObject $acl
    $verified = Get-Acl -LiteralPath $target
    if (!$verified.AreAccessRulesProtected) { throw 'Credential ACL protection was not applied.' }
    foreach ($rule in $verified.GetAccessRules($true, $true, [System.Security.Principal.SecurityIdentifier])) {
        if ($rule.IdentityReference.Value -notin $allowed) { throw 'Unexpected credential file access remains.' }
    }
    Write-Output ('Protected ' + (Split-Path -Leaf $target))
}
