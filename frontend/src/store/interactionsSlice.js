import { createSlice, createAsyncThunk } from '@reduxjs/toolkit'
import { api } from '../api/client'

const initialForm = {
  hcp_name: '',
  interaction_type: 'Meeting',
  date: '',
  time: '',
  attendees: '',
  topics_discussed: '',
  materials_shared: '',
  samples_distributed: '',
  sentiment: 'Neutral',
  outcomes: '',
  follow_up_actions: '',
}

export const saveInteraction = createAsyncThunk(
  'interactions/save',
  async (payload) => api.createInteraction(payload)
)

const interactionsSlice = createSlice({
  name: 'interactions',
  initialState: {
    form: initialForm,
    saved: [],
    status: 'idle',
    error: null,
  },
  reducers: {
    updateField(state, action) {
      const { field, value } = action.payload
      state.form[field] = value
    },
    applyFollowUp(state, action) {
      const existing = state.form.follow_up_actions
      state.form.follow_up_actions = existing ? `${existing}\n${action.payload}` : action.payload
    },
    resetForm(state) {
      state.form = initialForm
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(saveInteraction.pending, (state) => {
        state.status = 'saving'
      })
      .addCase(saveInteraction.fulfilled, (state, action) => {
        state.status = 'idle'
        state.saved.unshift(action.payload)
        state.form = initialForm
      })
      .addCase(saveInteraction.rejected, (state, action) => {
        state.status = 'idle'
        state.error = action.error.message
      })
  },
})

export const { updateField, applyFollowUp, resetForm } = interactionsSlice.actions
export default interactionsSlice.reducer
