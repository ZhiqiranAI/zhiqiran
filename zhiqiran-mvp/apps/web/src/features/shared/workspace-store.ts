import { create } from 'zustand'
import type { ContentItem, StructuredResponse, Subject } from '@zhiqiran/mvp-protocol'

type WorkspaceState = {
  subject: Subject
  loading: boolean
  error: string | null
  response: StructuredResponse | null
  streamLog: string[]
  activeStepIndex: number
  activeSegmentId: string | null
  setLoading: (loading: boolean) => void
  setError: (error: string | null) => void
  setResponse: (response: StructuredResponse | null) => void
  setItems: (items: ContentItem[]) => void
  updateItem: (itemId: string, updater: (item: ContentItem) => ContentItem) => void
  pushStreamLog: (line: string) => void
  clearStreamLog: () => void
  setActiveStepIndex: (index: number) => void
  setActiveSegmentId: (segmentId: string | null) => void
  reset: () => void
}

function hasItemChanged(current: ContentItem, next: ContentItem) {
  if (current === next) {
    return false
  }

  return JSON.stringify(current) !== JSON.stringify(next)
}

function createWorkspaceStore(subject: Subject) {
  return create<WorkspaceState>((set) => ({
    subject,
    loading: false,
    error: null,
    response: null,
    streamLog: [],
    activeStepIndex: 0,
    activeSegmentId: null,
    setLoading: (loading) => set({ loading }),
    setError: (error) => set({ error }),
    setResponse: (response) => set({ response }),
    setItems: (items) =>
      set((state) => ({
        response: state.response
          ? {
              ...state.response,
              items,
            }
          : null,
      })),
    updateItem: (itemId, updater) =>
      set((state) => {
        if (!state.response) {
          return { response: null }
        }

        let changed = false
        const items = state.response.items.map((item) => {
          if (item.id !== itemId) {
            return item
          }

          const nextItem = updater(item)
          if (!hasItemChanged(item, nextItem)) {
            return item
          }

          changed = true
          return nextItem
        })

        return {
          response: changed
            ? {
                ...state.response,
                items,
              }
            : state.response,
        }
      }),
    pushStreamLog: (line) =>
      set((state) => ({
        streamLog: [...state.streamLog, line],
      })),
    clearStreamLog: () => set({ streamLog: [] }),
    setActiveStepIndex: (activeStepIndex) => set({ activeStepIndex }),
    setActiveSegmentId: (activeSegmentId) => set({ activeSegmentId }),
    reset: () =>
      set({
        loading: false,
        error: null,
        response: null,
        streamLog: [],
        activeStepIndex: 0,
        activeSegmentId: null,
      }),
  }))
}

export const useShuWorkspaceStore = createWorkspaceStore('shu')
export const useWenWorkspaceStore = createWorkspaceStore('wen')
