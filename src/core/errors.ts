export class RapidStackError extends Error {
  constructor(
    message: string,
    public code: string,
    public details?: unknown
  ) {
    super(message)
    this.name = 'RapidStackError'
  }
}
export class FileOperationError extends RapidStackError {
  constructor(operation: string, path: string, cause: Error) {
    super(`Failed to ${operation} ${path}: ${cause.message}`, 'FILE_OPERATION_ERROR', {
      operation,
      path,
      cause,
    })
  }
}
export class ValidationError extends RapidStackError {
  constructor(
    message: string,
    public field: string
  ) {
    super(message, 'VALIDATION_ERROR', { field })
  }
}
export class TemplateError extends RapidStackError {
  constructor(template: string, reason: string) {
    super(`Template error in ${template}: ${reason}`, 'TEMPLATE_ERROR', { template, reason })
  }
}
