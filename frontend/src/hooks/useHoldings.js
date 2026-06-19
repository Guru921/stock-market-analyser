import { useState, useCallback } from 'react'
import axios from 'axios'

export function useHoldings() {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  const fetch = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await axios.get('/api/holdings')
      setData(res.data)
    } catch (e) {
      setError(e.response?.data?.error || 'Failed to load holdings')
    } finally {
      setLoading(false)
    }
  }, [])

  const addTransaction = useCallback(async (payload) => {
    await axios.post('/api/holdings/transaction', payload)
    await fetch()
  }, [fetch])

  const deleteHolding = useCallback(async (id) => {
    await axios.delete(`/api/holdings/${id}`)
    await fetch()
  }, [fetch])

  return { data, loading, error, fetch, addTransaction, deleteHolding }
}
