"use client"

import type React from "react"

import { useState, useRef } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Progress } from "@/components/ui/progress"
import { Upload, FileImage, Loader2, Save, Trash2 } from "lucide-react"
import { ocrService, type OCRResult } from "@/lib/ocr-service"
import { useToast } from "@/hooks/use-toast"

export default function OCRProcessor() {
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [isProcessing, setIsProcessing] = useState(false)
  const [ocrResult, setOcrResult] = useState<OCRResult | null>(null)
  const [resultKey, setResultKey] = useState("")
  const [isSaving, setIsSaving] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const { toast } = useToast()

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (file) {
      if (!file.type.startsWith("image/")) {
        toast({
          title: "Invalid file type",
          description: "Please select an image file",
          variant: "destructive",
        })
        return
      }

      setSelectedFile(file)
      const url = URL.createObjectURL(file)
      setPreviewUrl(url)
      setOcrResult(null)
      setResultKey("")
    }
  }

  const processImage = async () => {
    if (!selectedFile) return

    setIsProcessing(true)
    try {
      await ocrService.initializeWorker()
      const result = await ocrService.processImage(selectedFile)
      setOcrResult(result)

      // Generate a default key based on filename and timestamp
      const timestamp = new Date().toISOString().slice(0, 19).replace(/[:-]/g, "")
      const filename = selectedFile.name.replace(/\.[^/.]+$/, "")
      setResultKey(`${filename}_${timestamp}`)

      toast({
        title: "OCR completed",
        description: `Text extracted with ${result.confidence.toFixed(1)}% confidence`,
      })
    } catch (error) {
      console.error("OCR processing failed:", error)
      toast({
        title: "OCR failed",
        description: "Failed to process the image",
        variant: "destructive",
      })
    } finally {
      setIsProcessing(false)
    }
  }

  const saveResult = async () => {
    if (!ocrResult || !resultKey.trim()) {
      toast({
        title: "Missing data",
        description: "Please provide a key and ensure OCR result exists",
        variant: "destructive",
      })
      return
    }

    setIsSaving(true)
    try {
      const imageMetadata = {
        filename: selectedFile?.name,
        size: selectedFile?.size,
        type: selectedFile?.type,
      }

      await ocrService.saveOCRResult(resultKey.trim(), ocrResult, imageMetadata)

      toast({
        title: "Result saved",
        description: `OCR result saved with key: ${resultKey}`,
      })
    } catch (error) {
      console.error("Save failed:", error)
      toast({
        title: "Save failed",
        description: "Failed to save OCR result to database",
        variant: "destructive",
      })
    } finally {
      setIsSaving(false)
    }
  }

  const clearAll = () => {
    setSelectedFile(null)
    setPreviewUrl(null)
    setOcrResult(null)
    setResultKey("")
    if (fileInputRef.current) {
      fileInputRef.current.value = ""
    }
  }

  return (
    <div className="space-y-6">
      {/* File Upload Section */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Upload className="h-5 w-5" />
            Upload Image
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center gap-4">
            <Input ref={fileInputRef} type="file" accept="image/*" onChange={handleFileSelect} className="flex-1" />
            <Button onClick={() => fileInputRef.current?.click()} variant="outline">
              <FileImage className="h-4 w-4 mr-2" />
              Browse
            </Button>
          </div>

          {previewUrl && (
            <div className="mt-4">
              <img
                src={previewUrl || "/placeholder.svg"}
                alt="Preview"
                className="max-w-full h-auto max-h-64 rounded-lg border"
              />
            </div>
          )}

          <div className="flex gap-2">
            <Button onClick={processImage} disabled={!selectedFile || isProcessing} className="flex-1">
              {isProcessing ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Processing...
                </>
              ) : (
                "Process with OCR"
              )}
            </Button>
            <Button onClick={clearAll} variant="outline" disabled={isProcessing}>
              <Trash2 className="h-4 w-4 mr-2" />
              Clear
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* OCR Results Section */}
      {ocrResult && (
        <Card>
          <CardHeader>
            <CardTitle>OCR Results</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label htmlFor="confidence">Confidence Level</Label>
              <Progress value={ocrResult.confidence} className="mt-2" />
              <p className="text-sm text-muted-foreground mt-1">{ocrResult.confidence.toFixed(1)}% confidence</p>
            </div>

            <div>
              <Label htmlFor="extracted-text">Extracted Text</Label>
              <Textarea
                id="extracted-text"
                value={ocrResult.text}
                readOnly
                className="mt-2 min-h-32"
                placeholder="No text extracted"
              />
            </div>

            <div>
              <Label htmlFor="result-key">Save Key</Label>
              <Input
                id="result-key"
                value={resultKey}
                onChange={(e) => setResultKey(e.target.value)}
                placeholder="Enter a unique key to save this result"
                className="mt-2"
              />
            </div>

            <Button onClick={saveResult} disabled={isSaving || !resultKey.trim()} className="w-full">
              {isSaving ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <Save className="h-4 w-4 mr-2" />
                  Save to Database
                </>
              )}
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
