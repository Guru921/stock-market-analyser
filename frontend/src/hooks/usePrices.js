import { useState, useCallback } from 'react'
import axios from 'axios'

export function usePrices() {
  const [loading, setLoading] = useState(false)
  const [lastUpdated, setLastUpdated] = useState(null)

  const refreshAll = useCallback(async (onDone) => {
    setLoading(true)
    try {
      const res = await axios.post('/api/prices/refresh')
      setLastUpdated(new Date().toLocaleTimeString('en-IN'))
      if (onDone) onDone(res.data)
    } finally {
      setLoading(false)
    }
  }, [])

  return { loading, lastUpdated, refreshAll }
}
