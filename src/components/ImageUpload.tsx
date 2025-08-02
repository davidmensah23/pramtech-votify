import React, { useState, useRef } from 'react'
import { Camera, Upload, X, Image as ImageIcon, Loader2 } from 'lucide-react'
import { uploadCandidateImage, validateImageFile } from '../utils/imageUpload'

interface ImageUploadProps {
  currentImageUrl?: string
  currentThumbnailUrl?: string
  onImageChange: (imageUrl: string, thumbnailUrl: string) => void
  sessionCode: string
  disabled?: boolean
}

export function ImageUpload({ 
  currentImageUrl, 
  currentThumbnailUrl, 
  onImageChange, 
  sessionCode, 
  disabled = false 
}: ImageUploadProps) {
  const [uploading, setUploading] = useState(false)
  const [dragOver, setDragOver] = useState(false)
  const [error, setError] = useState('')
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleFileSelect = async (file: File) => {
    setError('')
    setUploading(true)

    // Validate file
    const validationError = validateImageFile(file)
    if (validationError) {
      setError(validationError)
      setUploading(false)
      return
    }

    // Create preview
    const preview = URL.createObjectURL(file)
    setPreviewUrl(preview)

    try {
      const result = await uploadCandidateImage(file, sessionCode)
      
      if (result.error) {
        setError(result.error)
        setPreviewUrl(null)
      } else {
        onImageChange(result.imageUrl, result.thumbnailUrl)
        // Keep preview until component unmounts or new image is selected
      }
    } catch (error) {
      console.error('Upload error:', error)
      setError(error instanceof Error ? error.message : 'Failed to upload image. Please try again.')
      setPreviewUrl(null)
    }

    setUploading(false)
  }

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      handleFileSelect(file)
    }
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setDragOver(false)
    
    const file = e.dataTransfer.files[0]
    if (file) {
      handleFileSelect(file)
    }
  }

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault()
    setDragOver(true)
  }

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault()
    setDragOver(false)
  }

  const removeImage = () => {
    setPreviewUrl(null)
    onImageChange('', '')
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  const currentImage = previewUrl || currentThumbnailUrl || currentImageUrl
  const hasImage = Boolean(currentImage)

  return (
    <div className="space-y-4">
      <label className="block text-sm font-medium text-gray-700">
        Profile Picture
      </label>
      
      {/* Image Preview */}
      {hasImage && (
        <div className="relative inline-block">
          <img
            src={currentImage}
            alt="Profile preview"
            className="h-32 w-32 rounded-xl object-cover border-2 border-gray-200 shadow-sm"
          />
          {!disabled && (
            <button
              type="button"
              onClick={removeImage}
              className="absolute -top-2 -right-2 bg-red-500 hover:bg-red-600 text-white rounded-full p-1 shadow-lg transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          )}
          {uploading && (
            <div className="absolute inset-0 bg-black bg-opacity-50 rounded-xl flex items-center justify-center">
              <Loader2 className="h-8 w-8 text-white animate-spin" />
            </div>
          )}
        </div>
      )}

      {/* Upload Area */}
      {!hasImage && !disabled && (
        <div
          className={`border-2 border-dashed rounded-xl p-8 text-center transition-colors ${
            dragOver
              ? 'border-blue-400 bg-blue-50'
              : 'border-gray-300 hover:border-gray-400'
          } ${uploading ? 'opacity-50 pointer-events-none' : ''}`}
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
        >
          {uploading ? (
            <div className="space-y-3">
              <Loader2 className="h-12 w-12 text-blue-600 mx-auto animate-spin" />
              <p className="text-gray-600">Uploading and creating thumbnail...</p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="bg-gray-100 p-4 rounded-full w-16 h-16 mx-auto flex items-center justify-center">
                <Camera className="h-8 w-8 text-gray-600" />
              </div>
              <div>
                <p className="text-lg font-medium text-gray-900 mb-1">
                  Upload Profile Picture
                </p>
                <p className="text-sm text-gray-600 mb-4">
                  Drag and drop an image here, or click to select
                </p>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors inline-flex items-center space-x-2"
                >
                  <Upload className="h-4 w-4" />
                  <span>Choose File</span>
                </button>
              </div>
              <p className="text-xs text-gray-500">
                Supports JPEG, PNG, WebP, GIF up to 5MB
              </p>
            </div>
          )}
        </div>
      )}

      {/* Replace Image Button */}
      {hasImage && !disabled && !uploading && (
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="bg-gray-100 hover:bg-gray-200 text-gray-700 px-4 py-2 rounded-lg text-sm font-medium transition-colors inline-flex items-center space-x-2"
        >
          <ImageIcon className="h-4 w-4" />
          <span>Change Image</span>
        </button>
      )}

      {/* Hidden File Input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        onChange={handleFileInputChange}
        className="hidden"
        disabled={disabled || uploading}
      />

      {/* Error Message */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-red-700 text-sm">
          {error}
        </div>
      )}

      {/* Upload Status */}
      {uploading && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 text-blue-700 text-sm">
          Processing image and creating thumbnail...
        </div>
      )}
    </div>
  )
}