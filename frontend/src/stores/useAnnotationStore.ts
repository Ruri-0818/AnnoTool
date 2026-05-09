import { create } from 'zustand'
import type { Item, Annotation, Label } from '../types'

interface AnnotationStore {
  currentDatasetId: number | null
  currentItemId: number | null
  items: Item[]
  annotations: Annotation[]
  labels: Label[]
  selectedItemIndex: number
  saveStatus: 'idle' | 'saving' | 'saved'

  setCurrentDataset: (id: number) => void
  setCurrentItem: (id: number) => void
  setItems: (items: Item[]) => void
  setAnnotations: (annotations: Annotation[]) => void
  addAnnotation: (annotation: Annotation) => void
  removeAnnotation: (id: number) => void
  updateAnnotationLabel: (id: number, labelId: number, labelName: string, labelColor: string) => void
  setLabels: (labels: Label[]) => void
  setSelectedItemIndex: (index: number) => void
  setSaveStatus: (status: 'idle' | 'saving' | 'saved') => void
  reset: () => void
}

export const useAnnotationStore = create<AnnotationStore>((set) => ({
  currentDatasetId: null,
  currentItemId: null,
  items: [],
  annotations: [],
  labels: [],
  selectedItemIndex: 0,
  saveStatus: 'idle',

  setCurrentDataset: (id) => set({ currentDatasetId: id }),
  setCurrentItem: (id) => set({ currentItemId: id }),
  setItems: (items) => set({ items }),
  setAnnotations: (annotations) => set({ annotations }),
  addAnnotation: (annotation) =>
    set((state) => ({ annotations: [...state.annotations, annotation] })),
  removeAnnotation: (id) =>
    set((state) => ({ annotations: state.annotations.filter((a) => a.id !== id) })),
  updateAnnotationLabel: (id, labelId, labelName, labelColor) =>
    set((state) => ({
      annotations: state.annotations.map((a) =>
        a.id === id ? { ...a, label_id: labelId, label_name: labelName, label_color: labelColor } : a
      ),
    })),
  setLabels: (labels) => set({ labels }),
  setSelectedItemIndex: (index) => set({ selectedItemIndex: index }),
  setSaveStatus: (status) => set({ saveStatus: status }),
  reset: () =>
    set({
      currentDatasetId: null,
      currentItemId: null,
      items: [],
      annotations: [],
      labels: [],
      selectedItemIndex: 0,
      saveStatus: 'idle',
    }),
}))
