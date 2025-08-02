import { supabase } from '../lib/supabase'
import { Candidate } from '../types/database'

export interface ImageUploadResult {
  imageUrl: string
  thumbnailUrl: string
}

export const validateImageFile = (file: File): string | null => {
  // Check file type
  const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp']
  if (!allowedTypes.includes(file.type)) {
    return 'Please select a valid image file (JPEG, PNG, or WebP)'
  }

  // Check file size (max 5MB)
  const maxSize = 5 * 1024 * 1024 // 5MB in bytes
  if (file.size > maxSize) {
    return 'Image file size must be less than 5MB'
  }

  return null
}

export const uploadCandidateImage = async (
  file: File, 
  sessionCode: string
): Promise<ImageUploadResult> => {
  // Validate file first
  const validationError = validateImageFile(file)
  if (validationError) {
    throw new Error(validationError)
  }

  try {
    console.log(`🔄 Uploading image for session: ${sessionCode}`)
    
    // Generate unique filename
    const fileExt = file.name.split('.').pop()
    const fileName = `${sessionCode}/${Date.now()}-${Math.random().toString(36).substring(2)}.${fileExt}`
    
    // Upload original image
    const { data: uploadData, error: uploadError } = await supabase.storage
      .from('candidate-images')
      .upload(fileName, file, {
        cacheControl: '3600',
        upsert: false,
        duplex: 'half' // Fix for some browser compatibility issues
      })

    if (uploadError) {
      console.error('Upload error:', uploadError)
      if (uploadError.message.includes('Duplicate')) {
        throw new Error('An image with this name already exists. Please try again.')
      } else if (uploadError.message.includes('size')) {
        throw new Error('Image file is too large. Please use an image smaller than 5MB.')
      } else if (uploadError.message.includes('network') || uploadError.message.includes('timeout')) {
        throw new Error('Network error during upload. Please check your connection and try again.')
      } else {
        throw new Error('Failed to upload image: ' + uploadError.message)
      }
    }

    // Get public URL for the uploaded image
    const { data: { publicUrl } } = supabase.storage
      .from('candidate-images')
      .getPublicUrl(uploadData.path)

    // Validate that the URL was generated correctly
    if (!publicUrl || !publicUrl.includes('candidate-images')) {
      throw new Error('Failed to generate image URL. Please try again.')
    }

    // Create thumbnail filename
    const thumbnailFileName = fileName.replace(/\.([^.]+)$/, '_thumb.$1')
    
    // For now, we'll use the same image for both original and thumbnail
    // In a production app, you might want to create an actual thumbnail
    const thumbnailUrl = publicUrl

    console.log(`✅ Image uploaded successfully: ${publicUrl}`)
    return {
      imageUrl: publicUrl,
      thumbnailUrl: thumbnailUrl
    }
  } catch (error) {
    console.error('Error uploading image:', error)
    if (error instanceof Error) {
      throw error // Re-throw with original message
    } else {
      throw new Error('Failed to upload image. Please try again.')
    }
  }
}

export const getOptimizedImageUrl = (candidate: Candidate, useThumbnail: boolean = false): string | null => {
  // First try thumbnail if requested and available
  if (useThumbnail && candidate.thumbnail_url && candidate.thumbnail_url.trim() !== '') {
    // Validate URL format
    try {
      new URL(candidate.thumbnail_url)
      return candidate.thumbnail_url
    } catch {
      // If thumbnail URL is invalid, fall back to main image
      console.warn('Invalid thumbnail URL for candidate:', candidate.name, candidate.thumbnail_url)
    }
  }
  
  // Fall back to main image URL
  if (candidate.image_url && candidate.image_url.trim() !== '') {
    try {
      new URL(candidate.image_url)
      return candidate.image_url
    } catch {
      console.warn('Invalid image URL for candidate:', candidate.name, candidate.image_url)
    }
  }
  
  // Return null if no valid image is available
  return null
}

export const deleteImageFromStorage = async (imageUrl: string): Promise<void> => {
  try {
    // Extract the file path from the URL
    const urlParts = imageUrl.split('/candidate-images/')
    if (urlParts.length !== 2) {
      console.warn('Invalid image URL format:', imageUrl)
      return
    }
    
    const filePath = urlParts[1]
    
    // Delete from storage
    const { error } = await supabase.storage
      .from('candidate-images')
      .remove([filePath])
    
    if (error) {
      console.error('Error deleting image from storage:', error)
    }
  } catch (error) {
    console.error('Error deleting image:', error)
  }
}