export interface MappingRule {
  id: string
  name: string
  description: string
  sourcePattern: RegExp | string
  targetFormat: string
  transformFunction?: (input: string) => string
  validationRules?: ValidationRule[]
}

export interface ValidationRule {
  type: "required" | "minLength" | "maxLength" | "pattern" | "custom"
  value?: any
  message: string
  customValidator?: (input: string) => boolean
}

export interface MappingResult {
  success: boolean
  mappedData: Record<string, any>
  errors: string[]
  warnings: string[]
}

export class DataMapper {
  private rules: MappingRule[] = []

  constructor() {
    // Initialize with some default mapping rules
    this.initializeDefaultRules()
  }

  private initializeDefaultRules(): void {
    this.rules = [
      {
        id: "email",
        name: "Email Extraction",
        description: "Extract and validate email addresses",
        sourcePattern: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/g,
        targetFormat: "email",
        validationRules: [
          {
            type: "pattern",
            value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
            message: "Invalid email format",
          },
        ],
      },
      {
        id: "phone",
        name: "Phone Number Extraction",
        description: "Extract and format phone numbers",
        sourcePattern: /(\+?1?[-.\s]?)?$$?([0-9]{3})$$?[-.\s]?([0-9]{3})[-.\s]?([0-9]{4})/g,
        targetFormat: "phone",
        transformFunction: (input: string) => {
          // Clean and format phone number
          const cleaned = input.replace(/\D/g, "")
          if (cleaned.length === 10) {
            return `(${cleaned.slice(0, 3)}) ${cleaned.slice(3, 6)}-${cleaned.slice(6)}`
          }
          return input
        },
      },
      {
        id: "date",
        name: "Date Extraction",
        description: "Extract and standardize dates",
        sourcePattern: /\b(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{2,4})\b/g,
        targetFormat: "date",
        transformFunction: (input: string) => {
          try {
            const date = new Date(input)
            return date.toISOString().split("T")[0]
          } catch {
            return input
          }
        },
      },
      {
        id: "currency",
        name: "Currency Extraction",
        description: "Extract monetary values",
        sourcePattern: /\$?\s*(\d{1,3}(?:,\d{3})*(?:\.\d{2})?)/g,
        targetFormat: "currency",
        transformFunction: (input: string) => {
          const cleaned = input.replace(/[$,\s]/g, "")
          const number = Number.parseFloat(cleaned)
          return isNaN(number) ? input : number.toFixed(2)
        },
      },
      {
        id: "address",
        name: "Address Extraction",
        description: "Extract address information",
        sourcePattern:
          /\d+\s+[A-Za-z\s]+(?:Street|St|Avenue|Ave|Road|Rd|Boulevard|Blvd|Lane|Ln|Drive|Dr|Court|Ct|Place|Pl)/gi,
        targetFormat: "address",
      },
    ]
  }

  addRule(rule: MappingRule): void {
    this.rules.push(rule)
  }

  removeRule(ruleId: string): void {
    this.rules = this.rules.filter((rule) => rule.id !== ruleId)
  }

  getRules(): MappingRule[] {
    return [...this.rules]
  }

  mapData(text: string, selectedRules?: string[]): MappingResult {
    const result: MappingResult = {
      success: true,
      mappedData: {},
      errors: [],
      warnings: [],
    }

    const rulesToApply = selectedRules ? this.rules.filter((rule) => selectedRules.includes(rule.id)) : this.rules

    for (const rule of rulesToApply) {
      try {
        const matches = this.extractMatches(text, rule)

        if (matches.length > 0) {
          const processedMatches = matches.map((match) => {
            let processed = match

            // Apply transformation function if exists
            if (rule.transformFunction) {
              processed = rule.transformFunction(processed)
            }

            // Validate the processed data
            const validationResult = this.validateData(processed, rule.validationRules || [])
            if (!validationResult.isValid) {
              result.errors.push(...validationResult.errors)
              result.warnings.push(...validationResult.warnings)
            }

            return processed
          })

          // Store results
          if (processedMatches.length === 1) {
            result.mappedData[rule.targetFormat] = processedMatches[0]
          } else {
            result.mappedData[rule.targetFormat] = processedMatches
          }
        }
      } catch (error) {
        result.errors.push(`Error applying rule ${rule.name}: ${error}`)
        result.success = false
      }
    }

    return result
  }

  private extractMatches(text: string, rule: MappingRule): string[] {
    const matches: string[] = []

    if (rule.sourcePattern instanceof RegExp) {
      const regexMatches = text.match(rule.sourcePattern)
      if (regexMatches) {
        matches.push(...regexMatches)
      }
    } else {
      // Simple string matching
      if (text.includes(rule.sourcePattern)) {
        matches.push(rule.sourcePattern)
      }
    }

    return matches
  }

  private validateData(
    data: string,
    rules: ValidationRule[],
  ): { isValid: boolean; errors: string[]; warnings: string[] } {
    const result = {
      isValid: true,
      errors: [] as string[],
      warnings: [] as string[],
    }

    for (const rule of rules) {
      switch (rule.type) {
        case "required":
          if (!data || data.trim().length === 0) {
            result.errors.push(rule.message)
            result.isValid = false
          }
          break

        case "minLength":
          if (data.length < rule.value) {
            result.errors.push(rule.message)
            result.isValid = false
          }
          break

        case "maxLength":
          if (data.length > rule.value) {
            result.warnings.push(rule.message)
          }
          break

        case "pattern":
          if (rule.value instanceof RegExp && !rule.value.test(data)) {
            result.errors.push(rule.message)
            result.isValid = false
          }
          break

        case "custom":
          if (rule.customValidator && !rule.customValidator(data)) {
            result.errors.push(rule.message)
            result.isValid = false
          }
          break
      }
    }

    return result
  }

  exportMappingConfig(): string {
    return JSON.stringify(this.rules, null, 2)
  }

  importMappingConfig(config: string): void {
    try {
      const rules = JSON.parse(config) as MappingRule[]
      this.rules = rules
    } catch (error) {
      throw new Error("Invalid mapping configuration format")
    }
  }
}

export const dataMapper = new DataMapper()
