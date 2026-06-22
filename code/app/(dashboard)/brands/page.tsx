'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Plus, Building2, Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { formatDate } from '@/lib/utils'

interface Brand {
  id: string
  name: string
  website: string | null
  industry: string | null
  brand_voice: { tone?: string } | null
  created_at: string
}

export default function BrandsPage() {
  const [brands, setBrands] = useState<Brand[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<Error | null>(null)

  useEffect(() => {
    loadBrands()
  }, [])

  const loadBrands = async () => {
    try {
      const response = await fetch('/api/brands')
      const result = await response.json()

      if (!result.success) {
        throw new Error(result.error || 'Failed to load brands')
      }

      setBrands(result.data || [])
    } catch (err: any) {
      setError(err)
      console.error('Error loading brands:', err)
    } finally {
      setLoading(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-muted-foreground">Loading brands...</div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Brands</h1>
          <p className="text-muted-foreground">Manage your brands and their marketing campaigns</p>
        </div>
        <Button asChild>
          <Link href="/brands/new">
            <Plus className="mr-2 h-4 w-4" />
            New Brand
          </Link>
        </Button>
      </div>

      {/* Error Display */}
      {error && (
        <Card className="border-red-200 bg-red-50">
          <CardHeader>
            <CardTitle className="text-red-700">Error Loading Brands</CardTitle>
            <CardDescription className="text-red-600">
              {error.message || 'An error occurred while fetching brands'}
            </CardDescription>
          </CardHeader>
        </Card>
      )}

      {/* Brands Grid */}
      {brands && brands.length > 0 ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {brands.map((brand) => (
            <Card key={brand.id} className="h-full flex flex-col">
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-2">
                    <Building2 className="h-5 w-5 text-primary" />
                    <CardTitle>{brand.name}</CardTitle>
                  </div>
                  {brand.industry && (
                    <Badge variant="secondary">{brand.industry}</Badge>
                  )}
                </div>
                <CardDescription>
                  {brand.website || 'No website specified'}
                </CardDescription>
              </CardHeader>
              <CardContent className="flex-1 flex flex-col justify-between">
                <div className="space-y-2 mb-4">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">Brand Voice:</span>
                    <span className="font-medium">
                      {brand.brand_voice?.tone || 'Not set'}
                    </span>
                  </div>
                  <div className="text-xs text-muted-foreground">
                    Created {formatDate(brand.created_at)}
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button asChild variant="outline" size="sm" className="flex-1">
                    <Link href={`/brands/${brand.id}/dashboard`}>
                      <Sparkles className="h-4 w-4 mr-2" />
                      Smart Dashboard
                    </Link>
                  </Button>
                  <Button asChild variant="outline" size="sm" className="flex-1">
                    <Link href={`/brands/${brand.id}`}>
                      Edit
                    </Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>No brands yet</CardTitle>
            <CardDescription>
              Get started by creating your first brand
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild>
              <Link href="/brands/new">
                <Plus className="mr-2 h-4 w-4" />
                Create Your First Brand
              </Link>
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
