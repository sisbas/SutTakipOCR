"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { CheckCircle, AlertTriangle, XCircle, Lightbulb, Shield } from "lucide-react"
import type { ValidationResult } from "@/lib/validation-service"

interface ValidationPanelProps {
  validationResults: ValidationResult[]
  title?: string
}

export default function ValidationPanel({ validationResults, title = "Validation Results" }: ValidationPanelProps) {
  if (validationResults.length === 0) {
    return null
  }

  const overallScore = Math.round(
    validationResults.reduce((sum, result) => sum + result.score, 0) / validationResults.length,
  )

  const totalErrors = validationResults.reduce((sum, result) => sum + result.errors.length, 0)
  const totalWarnings = validationResults.reduce((sum, result) => sum + result.warnings.length, 0)
  const allSuggestions = validationResults.flatMap((result) => result.suggestions)

  const getScoreColor = (score: number) => {
    if (score >= 80) return "text-green-600"
    if (score >= 60) return "text-yellow-600"
    return "text-red-600"
  }

  const getScoreVariant = (score: number) => {
    if (score >= 80) return "default"
    if (score >= 60) return "secondary"
    return "destructive"
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Shield className="h-5 w-5" />
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Overall Score */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium">Overall Quality Score</span>
            <Badge variant={getScoreVariant(overallScore)} className={getScoreColor(overallScore)}>
              {overallScore}/100
            </Badge>
          </div>
          <Progress value={overallScore} className="h-2" />
        </div>

        {/* Summary Stats */}
        <div className="grid grid-cols-3 gap-4 text-center">
          <div className="space-y-1">
            <div className="text-2xl font-bold text-red-600">{totalErrors}</div>
            <div className="text-xs text-muted-foreground">Errors</div>
          </div>
          <div className="space-y-1">
            <div className="text-2xl font-bold text-yellow-600">{totalWarnings}</div>
            <div className="text-xs text-muted-foreground">Warnings</div>
          </div>
          <div className="space-y-1">
            <div className="text-2xl font-bold text-blue-600">{allSuggestions.length}</div>
            <div className="text-xs text-muted-foreground">Suggestions</div>
          </div>
        </div>

        {/* Detailed Results */}
        <ScrollArea className="h-64">
          <div className="space-y-3">
            {validationResults.map((result, index) => (
              <div key={index} className="space-y-2">
                {/* Errors */}
                {result.errors.map((error, errorIndex) => (
                  <Alert key={`error-${errorIndex}`} variant="destructive">
                    <XCircle className="h-4 w-4" />
                    <AlertDescription>
                      <span className="font-medium">{error.field}:</span> {error.message}
                    </AlertDescription>
                  </Alert>
                ))}

                {/* Warnings */}
                {result.warnings.map((warning, warningIndex) => (
                  <Alert key={`warning-${warningIndex}`}>
                    <AlertTriangle className="h-4 w-4" />
                    <AlertDescription>
                      <span className="font-medium">{warning.field}:</span> {warning.message}
                    </AlertDescription>
                  </Alert>
                ))}
              </div>
            ))}
          </div>
        </ScrollArea>

        {/* Suggestions */}
        {allSuggestions.length > 0 && (
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-sm font-medium">
              <Lightbulb className="h-4 w-4" />
              Suggestions for Improvement
            </div>
            <div className="space-y-1">
              {[...new Set(allSuggestions)].map((suggestion, index) => (
                <div key={index} className="text-sm text-muted-foreground flex items-start gap-2">
                  <CheckCircle className="h-3 w-3 mt-0.5 text-blue-500" />
                  {suggestion}
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
