Add-Type -AssemblyName UIAutomationClient
Add-Type -AssemblyName UIAutomationTypes

$patterns = @("Allow", "Always Allow", "Run", "Keep Waiting", "Accept")

function Click-Button {
    param($name)
    try {
        $ae = [System.Windows.Automation.AutomationElement]::RootElement
        $condition = New-Object System.Windows.Automation.PropertyCondition([System.Windows.Automation.AutomationElement]::NameProperty, $name)
        $btn = $ae.FindFirst([System.Windows.Automation.TreeScope]::Descendants, $condition)
        
        if ($btn) {
            $invoke = $btn.GetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern)
            $invoke.Invoke()
            Write-Host "CLICKED"
            return $true
        }
    } catch {}
    return $false
}

foreach ($p in $patterns) {
    if (Click-Button -name $p) { break }
}
