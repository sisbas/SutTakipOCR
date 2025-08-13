export interface ValidationResult {
  isValid: boolean
  score: number // 0-100
  errors: ValidationError[]
  warnings: ValidationWarning[]
  suggestions: string[]
}

export interface ValidationError {
  type: "critical" | "major" | "minor"
  field: string
  message: string
  code: string
}

export interface ValidationWarning {
  field: string
  message: string
  code: string
}

export interface OCRQualityMetrics {
  confidence: number
  textLength: number
  wordCount: number
  averageWordConfidence: number
  suspiciousCharacters: string[]
  readabilityScore: number
}

export class ValidationService {
  private static instance: ValidationService

  private constructor() {}

  static getInstance(): ValidationService {
    if (!ValidationService.instance) {
      ValidationService.instance = new ValidationService()
    }
    return ValidationService.instance
  }

  // OCR Quality Validation
  validateOCRQuality(ocrResult: any): ValidationResult {
    const result: ValidationResult = {
      isValid: true,
      score: 100,
      errors: [],
      warnings: [],
      suggestions: [],
    }

    const metrics = this.calculateOCRMetrics(ocrResult)

    // Check overall confidence
    if (metrics.confidence < 50) {
      result.errors.push({
        type: "critical",
        field: "confidence",
        message: "OCR confidence is very low. Results may be unreliable.",
        code: "LOW_CONFIDENCE",
      })
      result.isValid = false
      result.score -= 40
    } else if (metrics.confidence < 70) {
      result.warnings.push({
        field: "confidence",
        message: "OCR confidence is moderate. Consider using a higher quality image.",
        code: "MODERATE_CONFIDENCE",
      })
      result.score -= 20
    }

    // Check text length
    if (metrics.textLength < 10) {
      result.warnings.push({
        field: "text",
        message: "Very little text was extracted. Image may be unclear or contain no text.",
        code: "SHORT_TEXT",
      })
      result.score -= 15
    }

    // Check for suspicious characters
    if (metrics.suspiciousCharacters.length > 0) {
      result.warnings.push({
        field: "characters",
        message: `Suspicious characters detected: ${metrics.suspiciousCharacters.join(", ")}`,
        code: "SUSPICIOUS_CHARS",
      })
      result.score -= 10
    }

    // Check readability
    if (metrics.readabilityScore < 30) {
      result.warnings.push({
        field: "readability",
        message: "Text appears to have poor readability. Consider image preprocessing.",
        code: "POOR_READABILITY",
      })
      result.score -= 15
    }

    // Add suggestions based on issues found
    this.addOCRSuggestions(result, metrics)

    return result
  }

  // Data Mapping Validation
  validateMappingResult(mappingResult: any, originalText: string): ValidationResult {
    const result: ValidationResult = {
      isValid: true,
      score: 100,
      errors: [],
      warnings: [],
      suggestions: [],
    }

    // Check if any data was extracted
    if (Object.keys(mappingResult.mappedData).length === 0) {
      result.warnings.push({
        field: "extraction",
        message: "No structured data was extracted from the text.",
        code: "NO_DATA_EXTRACTED",
      })
      result.score -= 30
    }

    // Validate each extracted data type
    for (const [dataType, value] of Object.entries(mappingResult.mappedData)) {
      const fieldValidation = this.validateDataField(dataType, value as any)
      if (!fieldValidation.isValid) {
        result.errors.push(...fieldValidation.errors)
        result.warnings.push(...fieldValidation.warnings)
        result.score -= fieldValidation.errors.length * 10
      }
    }

    // Check for data consistency
    const consistencyCheck = this.checkDataConsistency(mappingResult.mappedData)
    if (!consistencyCheck.isValid) {
      result.warnings.push(...consistencyCheck.warnings)
      result.score -= 15
    }

    // Add mapping-specific suggestions
    this.addMappingSuggestions(result, mappingResult, originalText)

    return result
  }

  // Database Validation
  validateBeforeSave(key: string, data: any): ValidationResult {
    const result: ValidationResult = {
      isValid: true,
      score: 100,
      errors: [],
      warnings: [],
      suggestions: [],
    }

    // Validate key format
    if (!key || key.trim().length === 0) {
      result.errors.push({
        type: "critical",
        field: "key",
        message: "Key cannot be empty.",
        code: "EMPTY_KEY",
      })
      result.isValid = false
    } else if (key.length > 100) {
      result.errors.push({
        type: "major",
        field: "key",
        message: "Key is too long (max 100 characters).",
        code: "KEY_TOO_LONG",
      })
      result.isValid = false
    } else if (!/^[a-zA-Z0-9_-]+$/.test(key)) {
      result.warnings.push({
        field: "key",
        message: "Key contains special characters. Consider using only letters, numbers, hyphens, and underscores.",
        code: "KEY_SPECIAL_CHARS",
      })
      result.score -= 10
    }

    // Validate data structure
    try {
      JSON.stringify(data)
    } catch (error) {
      result.errors.push({
        type: "critical",
        field: "data",
        message: "Data cannot be serialized to JSON.",
        code: "INVALID_JSON",
      })
      result.isValid = false
    }

    // Check data size
    const dataSize = JSON.stringify(data).length
    if (dataSize > 1000000) {
      // 1MB limit
      result.errors.push({
        type: "major",
        field: "data",
        message: "Data size exceeds 1MB limit.",
        code: "DATA_TOO_LARGE",
      })
      result.isValid = false
    } else if (dataSize > 100000) {
      // 100KB warning
      result.warnings.push({
        field: "data",
        message: "Data size is large (>100KB). Consider optimizing.",
        code: "DATA_SIZE_WARNING",
      })
      result.score -= 10
    }

    return result
  }

  // Helper Methods
  private calculateOCRMetrics(ocrResult: any): OCRQualityMetrics {
    const text = ocrResult.text || ""
    const words = ocrResult.words || []

    const averageWordConfidence =
      words.length > 0 ? words.reduce((sum: number, word: any) => sum + (word.confidence || 0), 0) / words.length : 0

    const suspiciousChars = this.findSuspiciousCharacters(text)
    const readabilityScore = this.calculateReadabilityScore(text)

    return {
      confidence: ocrResult.confidence || 0,
      textLength: text.length,
      wordCount: words.length,
      averageWordConfidence,
      suspiciousCharacters: suspiciousChars,
      readabilityScore,
    }
  }

  private findSuspiciousCharacters(text: string): string[] {
    const suspicious = []
    const suspiciousPatterns = [
      /[^\x00-\x7F]/g, // Non-ASCII characters
      /[|\\]/g, // Common OCR mistakes
      /\s{3,}/g, // Multiple spaces
    ]

    for (const pattern of suspiciousPatterns) {
      const matches = text.match(pattern)
      if (matches) {
        suspicious.push(...matches)
      }
    }

    return [...new Set(suspicious)]
  }

  private calculateReadabilityScore(text: string): number {
    if (!text || text.length === 0) return 0

    const sentences = text.split(/[.!?]+/).filter((s) => s.trim().length > 0)
    const words = text.split(/\s+/).filter((w) => w.length > 0)
    const syllables = words.reduce((count, word) => count + this.countSyllables(word), 0)

    if (sentences.length === 0 || words.length === 0) return 0

    // Simplified Flesch Reading Ease formula
    const avgWordsPerSentence = words.length / sentences.length
    const avgSyllablesPerWord = syllables / words.length

    const score = 206.835 - 1.015 * avgWordsPerSentence - 84.6 * avgSyllablesPerWord

    return Math.max(0, Math.min(100, score))
  }

  private countSyllables(word: string): number {
    word = word.toLowerCase()
    if (word.length <= 3) return 1
    word = word.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, "")
    word = word.replace(/^y/, "")
    const matches = word.match(/[aeiouy]{1,2}/g)
    return matches ? matches.length : 1
  }

  private validateDataField(dataType: string, value: any): ValidationResult {
    const result: ValidationResult = {
      isValid: true,
      score: 100,
      errors: [],
      warnings: [],
      suggestions: [],
    }

    switch (dataType) {
      case "email":
        if (!this.isValidEmail(value)) {
          result.errors.push({
            type: "major",
            field: dataType,
            message: "Invalid email format detected.",
            code: "INVALID_EMAIL",
          })
          result.isValid = false
        }
        break

      case "phone":
        if (!this.isValidPhone(value)) {
          result.warnings.push({
            field: dataType,
            message: "Phone number format may be incorrect.",
            code: "INVALID_PHONE",
          })
        }
        break

      case "date":
        if (!this.isValidDate(value)) {
          result.warnings.push({
            field: dataType,
            message: "Date format may be incorrect.",
            code: "INVALID_DATE",
          })
        }
        break

      case "currency":
        if (!this.isValidCurrency(value)) {
          result.warnings.push({
            field: dataType,
            message: "Currency format may be incorrect.",
            code: "INVALID_CURRENCY",
          })
        }
        break
    }

    return result
  }

  private checkDataConsistency(mappedData: Record<string, any>): ValidationResult {
    const result: ValidationResult = {
      isValid: true,
      score: 100,
      errors: [],
      warnings: [],
      suggestions: [],
    }

    // Check for conflicting data
    if (mappedData.email && mappedData.phone) {
      // Both contact methods present - good
    } else if (!mappedData.email && !mappedData.phone) {
      result.warnings.push({
        field: "contact",
        message: "No contact information (email or phone) was extracted.",
        code: "NO_CONTACT_INFO",
      })
    }

    return result
  }

  private addOCRSuggestions(result: ValidationResult, metrics: OCRQualityMetrics): void {
    if (metrics.confidence < 70) {
      result.suggestions.push("Try using a higher resolution image or better lighting")
      result.suggestions.push("Ensure the text is clearly visible and not blurry")
    }

    if (metrics.suspiciousCharacters.length > 0) {
      result.suggestions.push("Review extracted text for OCR errors and correct manually if needed")
    }

    if (metrics.readabilityScore < 50) {
      result.suggestions.push("Consider preprocessing the image to improve text clarity")
    }
  }

  private addMappingSuggestions(result: ValidationResult, mappingResult: any, originalText: string): void {
    if (Object.keys(mappingResult.mappedData).length === 0) {
      result.suggestions.push("Try adding custom mapping rules for your specific data types")
      result.suggestions.push("Review the original text to identify patterns that could be extracted")
    }

    if (result.errors.length > 0) {
      result.suggestions.push("Review and correct the extracted data before saving")
    }
  }

  // Validation helper methods
  private isValidEmail(email: string): boolean {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    return emailRegex.test(email)
  }

  private isValidPhone(phone: string): boolean {
    const phoneRegex = /^[+]?[1-9][\d]{0,15}$/
    const cleaned = phone.replace(/\D/g, "")
    return cleaned.length >= 10 && cleaned.length <= 15
  }

  private isValidDate(date: string): boolean {
    const parsedDate = new Date(date)
    return !isNaN(parsedDate.getTime())
  }

  private isValidCurrency(currency: string): boolean {
    const currencyRegex = /^\d+(\.\d{2})?$/
    return currencyRegex.test(currency)
  }
}

export const validationService = ValidationService.getInstance()
