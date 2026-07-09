import { createSlice, createAsyncThunk } from '@reduxjs/toolkit'
import { api } from '../api/client'

export const sendChatMessage = createAsyncThunk(
  'chat/send',
  async (message) => {
    const response = await api.chat(message)
    return { userMessage: message, response }
  }
)

const chatSlice = createSlice({
  name: 'chat',
  initialState: {
    messages: [],
    status: 'idle',
  },
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(sendChatMessage.pending, (state) => {
        state.status = 'sending'
      })
      .addCase(sendChatMessage.fulfilled, (state, action) => {
        const { userMessage, response } = action.payload
        state.messages.push({ role: 'user', text: userMessage })
        state.messages.push({
          role: 'assistant',
          text: response.reply,
          tool: response.tool_used,
        })
        state.status = 'idle'
      })
      .addCase(sendChatMessage.rejected, (state, action) => {
        state.messages.push({ role: 'assistant', text: `Error: ${action.error.message}` })
        state.status = 'idle'
      })
  },
})

export default chatSlice.reducer
