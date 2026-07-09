import LogInteractionForm from './components/LogInteractionForm'
import AIAssistantPanel from './components/AIAssistantPanel'

export default function App() {
  return (
    <div className="page">
      <div className="page-title">Log HCP Interaction</div>
      <div className="layout">
        <LogInteractionForm />
        <AIAssistantPanel />
      </div>
    </div>
  )
}
