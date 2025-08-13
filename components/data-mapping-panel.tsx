"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
import { Badge } from "@/components/ui/badge"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Settings, Play, Download, AlertCircle, CheckCircle, Info, Plus, Trash2 } from "lucide-react"
import { dataMapper, type MappingRule, type MappingResult } from "@/lib/data-mapper"
import { useToast } from "@/hooks/use-toast"

interface DataMappingPanelProps {
  inputText: string
  onMappingResult?: (result: MappingResult) => void
}

export default function DataMappingPanel({ inputText, onMappingResult }: DataMappingPanelProps) {
  const [rules, setRules] = useState<MappingRule[]>([])
  const [selectedRules, setSelectedRules] = useState<string[]>([])
  const [mappingResult, setMappingResult] = useState<MappingResult | null>(null)
  const [isProcessing, setIsProcessing] = useState(false)
  const [showAddRule, setShowAddRule] = useState(false)
  const [newRule, setNewRule] = useState({
    name: "",
    description: "",
    pattern: "",
    targetFormat: "",
  })
  const { toast } = useToast()

  useEffect(() => {
    setRules(dataMapper.getRules())
    setSelectedRules(dataMapper.getRules().map((rule) => rule.id))
  }, [])

  const handleRuleToggle = (ruleId: string, checked: boolean) => {
    if (checked) {
      setSelectedRules((prev) => [...prev, ruleId])
    } else {
      setSelectedRules((prev) => prev.filter((id) => id !== ruleId))
    }
  }

  const processMapping = async () => {
    if (!inputText.trim()) {
      toast({
        title: "No input text",
        description: "Please provide text to process",
        variant: "destructive",
      })
      return
    }

    setIsProcessing(true)
    try {
      const result = dataMapper.mapData(inputText, selectedRules)
      setMappingResult(result)
      onMappingResult?.(result)

      toast({
        title: "Mapping completed",
        description: `Found ${Object.keys(result.mappedData).length} data types`,
      })
    } catch (error) {
      console.error("Mapping failed:", error)
      toast({
        title: "Mapping failed",
        description: "Failed to process data mapping",
        variant: "destructive",
      })
    } finally {
      setIsProcessing(false)
    }
  }

  const addCustomRule = () => {
    if (!newRule.name || !newRule.pattern || !newRule.targetFormat) {
      toast({
        title: "Missing fields",
        description: "Please fill in all required fields",
        variant: "destructive",
      })
      return
    }

    try {
      const rule: MappingRule = {
        id: `custom_${Date.now()}`,
        name: newRule.name,
        description: newRule.description,
        sourcePattern: new RegExp(newRule.pattern, "gi"),
        targetFormat: newRule.targetFormat.toLowerCase().replace(/\s+/g, "_"),
      }

      dataMapper.addRule(rule)
      setRules(dataMapper.getRules())
      setSelectedRules((prev) => [...prev, rule.id])
      setNewRule({ name: "", description: "", pattern: "", targetFormat: "" })
      setShowAddRule(false)

      toast({
        title: "Rule added",
        description: `Custom rule "${rule.name}" has been added`,
      })
    } catch (error) {
      toast({
        title: "Invalid pattern",
        description: "Please check your regular expression pattern",
        variant: "destructive",
      })
    }
  }

  const removeRule = (ruleId: string) => {
    dataMapper.removeRule(ruleId)
    setRules(dataMapper.getRules())
    setSelectedRules((prev) => prev.filter((id) => id !== ruleId))

    toast({
      title: "Rule removed",
      description: "Custom rule has been removed",
    })
  }

  const exportConfig = () => {
    const config = dataMapper.exportMappingConfig()
    const blob = new Blob([config], { type: "application/json" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = "mapping-rules.json"
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-6">
      {/* Mapping Rules Configuration */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Settings className="h-5 w-5" />
            Data Mapping Rules
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <ScrollArea className="h-64">
            <div className="space-y-3">
              {rules.map((rule) => (
                <div key={rule.id} className="flex items-center justify-between p-3 border rounded-lg">
                  <div className="flex items-center space-x-3">
                    <Checkbox
                      checked={selectedRules.includes(rule.id)}
                      onCheckedChange={(checked) => handleRuleToggle(rule.id, !!checked)}
                    />
                    <div>
                      <div className="font-medium">{rule.name}</div>
                      <div className="text-sm text-muted-foreground">{rule.description}</div>
                      <Badge variant="secondary" className="mt-1">
                        {rule.targetFormat}
                      </Badge>
                    </div>
                  </div>
                  {rule.id.startsWith("custom_") && (
                    <Button variant="ghost" size="sm" onClick={() => removeRule(rule.id)}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              ))}
            </div>
          </ScrollArea>

          <div className="flex gap-2">
            <Button onClick={processMapping} disabled={isProcessing || !inputText.trim()}>
              {isProcessing ? (
                <>
                  <Settings className="h-4 w-4 mr-2 animate-spin" />
                  Processing...
                </>
              ) : (
                <>
                  <Play className="h-4 w-4 mr-2" />
                  Apply Mapping
                </>
              )}
            </Button>
            <Button variant="outline" onClick={() => setShowAddRule(!showAddRule)}>
              <Plus className="h-4 w-4 mr-2" />
              Add Rule
            </Button>
            <Button variant="outline" onClick={exportConfig}>
              <Download className="h-4 w-4 mr-2" />
              Export
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Add Custom Rule */}
      {showAddRule && (
        <Card>
          <CardHeader>
            <CardTitle>Add Custom Mapping Rule</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="rule-name">Rule Name</Label>
                <Input
                  id="rule-name"
                  value={newRule.name}
                  onChange={(e) => setNewRule((prev) => ({ ...prev, name: e.target.value }))}
                  placeholder="e.g., Social Security Number"
                />
              </div>
              <div>
                <Label htmlFor="target-format">Target Format</Label>
                <Input
                  id="target-format"
                  value={newRule.targetFormat}
                  onChange={(e) => setNewRule((prev) => ({ ...prev, targetFormat: e.target.value }))}
                  placeholder="e.g., ssn"
                />
              </div>
            </div>
            <div>
              <Label htmlFor="rule-description">Description</Label>
              <Input
                id="rule-description"
                value={newRule.description}
                onChange={(e) => setNewRule((prev) => ({ ...prev, description: e.target.value }))}
                placeholder="Brief description of what this rule extracts"
              />
            </div>
            <div>
              <Label htmlFor="rule-pattern">Regular Expression Pattern</Label>
              <Input
                id="rule-pattern"
                value={newRule.pattern}
                onChange={(e) => setNewRule((prev) => ({ ...prev, pattern: e.target.value }))}
                placeholder="e.g., \d{3}-\d{2}-\d{4}"
              />
            </div>
            <div className="flex gap-2">
              <Button onClick={addCustomRule}>Add Rule</Button>
              <Button variant="outline" onClick={() => setShowAddRule(false)}>
                Cancel
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Mapping Results */}
      {mappingResult && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              {mappingResult.success ? (
                <CheckCircle className="h-5 w-5 text-green-500" />
              ) : (
                <AlertCircle className="h-5 w-5 text-red-500" />
              )}
              Mapping Results
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Extracted Data */}
            {Object.keys(mappingResult.mappedData).length > 0 && (
              <div>
                <Label>Extracted Data</Label>
                <div className="mt-2 space-y-2">
                  {Object.entries(mappingResult.mappedData).map(([key, value]) => (
                    <div key={key} className="p-3 bg-muted rounded-lg">
                      <div className="font-medium capitalize">{key.replace(/_/g, " ")}</div>
                      <div className="text-sm">{Array.isArray(value) ? value.join(", ") : String(value)}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Errors */}
            {mappingResult.errors.length > 0 && (
              <div>
                <Label className="text-red-600">Errors</Label>
                <div className="mt-2 space-y-1">
                  {mappingResult.errors.map((error, index) => (
                    <div key={index} className="flex items-center gap-2 text-sm text-red-600">
                      <AlertCircle className="h-4 w-4" />
                      {error}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Warnings */}
            {mappingResult.warnings.length > 0 && (
              <div>
                <Label className="text-yellow-600">Warnings</Label>
                <div className="mt-2 space-y-1">
                  {mappingResult.warnings.map((warning, index) => (
                    <div key={index} className="flex items-center gap-2 text-sm text-yellow-600">
                      <Info className="h-4 w-4" />
                      {warning}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  )
}
