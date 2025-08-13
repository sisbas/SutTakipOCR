import Tesseract from "tesseract.js"
import { supabase } from "./supabase/client"

export interface OCRResult {
  text: string
  confidence: number
  words: Array<{
    text: string
    confidence: number
    bbox: {
      x0: number
      y0: number
      x1: number
      y1: number
    }
  }>
}

export class OCRService {
  private static instance: OCRService
  private worker: Tesseract.Worker | null = null

  private constructor() {}

  static getInstance(): OCRService {
    if (!OCRService.instance) {
      OCRService.instance = new OCRService()
    }
    return OCRService.instance
  }

  async initializeWorker(): Promise<void> {
    if (this.worker) return

    this.worker = await Tesseract.createWorker("eng", 1, {
      logger: (m) => console.log(m),
    })
  }

  async processImage(imageFile: File): Promise<OCRResult> {
    if (!this.worker) {
      await this.initializeWorker()
    }

    if (!this.worker) {
      throw new Error("Failed to initialize OCR worker")
    }

    const { data } = await this.worker.recognize(imageFile)

    return {
      text: data.text,
      confidence: data.confidence,
      words: data.words.map((word) => ({
        text: word.text,
        confidence: word.confidence,
        bbox: word.bbox,
      })),
    }
  }

  async saveOCRResult(key: string, result: OCRResult, imageMetadata?: any): Promise<void> {
    const value = {
      ocr_result: result,
      image_metadata: imageMetadata || {},
      processed_at: new Date().toISOString(),
    }

    const { error } = await supabase.from("ocr_data").upsert({
      key,
      value: JSON.stringify(value),
    })

    if (error) {
      throw new Error(`Failed to save OCR result: ${error.message}`)
    }
  }

  async getOCRResult(key: string): Promise<any | null> {
    const { data, error } = await supabase.from("ocr_data").select("value").eq("key", key).single()

    if (error) {
      if (error.code === "PGRST116") {
        return null // No data found
      }
      throw new Error(`Failed to get OCR result: ${error.message}`)
    }

    return JSON.parse(data.value)
  }

  async getAllOCRResults(): Promise<Array<{ key: string; value: any; created_at: string }>> {
    const { data, error } = await supabase
      .from("ocr_data")
      .select("key, value, created_at")
      .order("created_at", { ascending: false })

    if (error) {
      throw new Error(`Failed to get OCR results: ${error.message}`)
    }

    return data.map((item) => ({
      key: item.key,
      value: JSON.parse(item.value),
      created_at: item.created_at,
    }))
  }

  async deleteOCRResult(key: string): Promise<void> {
    const { error } = await supabase.from("ocr_data").delete().eq("key", key)

    if (error) {
      throw new Error(`Failed to delete OCR result: ${error.message}`)
    }
  }

  async terminate(): Promise<void> {
    if (this.worker) {
      await this.worker.terminate()
      this.worker = null
    }
  }
}

export const ocrService = OCRService.getInstance()
