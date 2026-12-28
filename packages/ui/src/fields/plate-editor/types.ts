/**
 * Plate Editor Types
 * Common type definitions for plate editor components
 */

import type { CSSProperties } from 'react'
import type { Value } from 'platejs'

// Re-export Value type for consumers
export type { Value }

/**
 * Mention item for @ mentions (used in Standard editor)
 */
export interface MentionItem {
  id: string
  label: string
  avatarUrl?: string
  description?: string
}

/**
 * Base props for all plate editor levels
 */
export interface PlateEditorBaseProps {
  /** Editor content value */
  value?: Value
  /** Callback when content changes */
  onChange?: (value: Value) => void
  /** Placeholder text */
  placeholder?: string
  /** Read-only mode */
  readOnly?: boolean
  /** Disabled state */
  disabled?: boolean
  /** Additional CSS class */
  className?: string
  /**
   * Inline style of the editor's frame, the box that holds the toolbar and the content. A field
   * that draws a part inside the frame keeps the toolbar and the text clear of it with a padding here.
   */
  style?: CSSProperties
  /** Default (initial) height of the editor */
  defaultHeight?: number | string
  /** Minimum height of the editor */
  minHeight?: number | string
  /** Maximum height of the editor */
  maxHeight?: number | string
  /** Enable vertical resize (default: true) */
  resizable?: boolean
  /** Show toolbar (default: true) */
  showToolbar?: boolean
  /** Auto-focus on mount */
  autoFocus?: boolean
  /** Id of the element naming the editable area, such as the field's label */
  'aria-labelledby'?: string
  /** Ids of what the field says of itself (an error, a help text) */
  'aria-describedby'?: string
}

/**
 * Level 1: Basic Editor Props
 * Includes: Bold, Italic, Underline, Strikethrough, Heading(H1-H3), List, Link
 */
export interface PlateEditorBasicProps extends PlateEditorBaseProps {}

/**
 * Level 2: Standard Editor Props
 * Includes: Basic + Image, Blockquote, Code/CodeBlock
 */
export interface PlateEditorStandardProps extends PlateEditorBaseProps {
  /** Custom image upload handler */
  onImageUpload?: (file: File) => Promise<string>
  /** Maximum image file size in bytes (default: 5MB) */
  maxImageSize?: number
  /** Accepted image formats (default: ['image/jpeg', 'image/png', 'image/gif', 'image/webp']) */
  acceptedImageFormats?: string[]
}

/**
 * Level 3: Advanced Editor Props
 * Includes: Basic + Font styles, Text align, Tables (no image/mention)
 * Features: Font size, Font color, Background color, Text alignment, Subscript/Superscript, Tables
 */
export interface PlateEditorAdvancedProps extends PlateEditorBaseProps {}

/**
 * Default maximum image file size in bytes (5MB)
 */
export const DEFAULT_MAX_IMAGE_SIZE = 5 * 1024 * 1024

/**
 * Default accepted image formats
 */
export const DEFAULT_ACCEPTED_IMAGE_FORMATS = ['image/jpeg', 'image/png', 'image/gif', 'image/webp']

/**
 * Default image upload config
 */
export const DEFAULT_IMAGE_CONFIG = {
  maxSize: DEFAULT_MAX_IMAGE_SIZE,
  acceptedFormats: DEFAULT_ACCEPTED_IMAGE_FORMATS,
}

/**
 * Default editor value (empty paragraph)
 */
export const EMPTY_EDITOR_VALUE: Value = [
  {
    type: 'p',
    children: [{ text: '' }],
  },
]
