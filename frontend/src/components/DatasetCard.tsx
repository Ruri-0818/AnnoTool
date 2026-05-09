import { Link } from 'react-router-dom'
import { Image, FileText } from 'lucide-react'
import type { Dataset } from '../types'

interface DatasetCardProps {
  dataset: Dataset
}

export default function DatasetCard({ dataset }: DatasetCardProps) {
  const progress =
    dataset.item_count > 0
      ? Math.round((dataset.annotated_count / dataset.item_count) * 100)
      : 0

  return (
    <Link
      to={`/datasets/${dataset.id}`}
      className="block bg-white rounded-lg border border-gray-200 p-5 hover:shadow-md transition-shadow"
    >
      <div className="flex items-start justify-between mb-3">
        <h3 className="text-lg font-semibold text-gray-900 truncate">
          {dataset.name}
        </h3>
        <span
          className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium ${
            dataset.data_type === 'image'
              ? 'bg-blue-100 text-blue-700'
              : 'bg-green-100 text-green-700'
          }`}
        >
          {dataset.data_type === 'image' ? (
            <Image className="w-3 h-3" />
          ) : (
            <FileText className="w-3 h-3" />
          )}
          {dataset.data_type}
        </span>
      </div>

      {dataset.description && (
        <p className="text-sm text-gray-500 mb-3 line-clamp-2">
          {dataset.description}
        </p>
      )}

      <div className="text-sm text-gray-600 mb-3">
        {dataset.item_count} items · {dataset.annotated_count} annotated
      </div>

      <div className="w-full bg-gray-200 rounded-full h-2">
        <div
          className="bg-blue-500 h-2 rounded-full transition-all"
          style={{ width: `${progress}%` }}
        />
      </div>
      <div className="text-xs text-gray-500 mt-1 text-right">{progress}%</div>
    </Link>
  )
}
