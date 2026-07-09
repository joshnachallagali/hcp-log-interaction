import { useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { sendChatMessage } from '../store/chatSlice'
import { applyFollowUp } from '../store/interactionsSlice'

export default function AIAssistantPanel() {
  const dispatch = useDispatch()
  const messages = useSelector((state) => state.chat.messages)
  const status = useSelector((state) => state.chat.status)
  const [input, setInput] = useState('')

  const handleSend = () => {
    if (!input.trim()) return
    dispatch(sendChatMessage(input.trim()))
    setInput('')
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') handleSend()
  }

  return (
    <div className="card">
      <div className="assistant-header">🌐 AI Assistant</div>
      <div className="assistant-sub">Log interaction via chat</div>

      <div className="chat-log">
        {messages.length === 0 && (
          <div className="subcard-empty">
            Log interaction details here (e.g. "Met Dr. Smith, discussed Product X
            efficacy, positive sentiment, shared brochure") or ask for help.
          </div>
        )}
        {messages.map((m, i) => (
          <div key={i} className={`chat-bubble ${m.role}`}>
            {m.text}
            {m.tool && <div className="tool-tag">tool: {m.tool}</div>}
          </div>
        ))}
        {status === 'sending' && <div className="chat-bubble assistant">Thinking...</div>}
      </div>

      <div className="chat-input-row">
        <input
          placeholder="Describe interaction..."
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
        />
        <button className="btn-secondary" onClick={handleSend}>
          Log
        </button>
      </div>
    </div>
  )
}
