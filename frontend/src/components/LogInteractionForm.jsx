import { useDispatch, useSelector } from 'react-redux'
import { updateField, saveInteraction } from '../store/interactionsSlice'

export default function LogInteractionForm() {
  const dispatch = useDispatch()
  const form = useSelector((state) => state.interactions.form)
  const status = useSelector((state) => state.interactions.status)

  const set = (field) => (e) =>
    dispatch(updateField({ field, value: e.target.value }))

  const handleSubmit = (e) => {
    e.preventDefault()
    dispatch(saveInteraction(form))
  }

  return (
    <form className="card" onSubmit={handleSubmit}>
      <div className="card-header">Interaction Details</div>

      <div className="field-row">
        <div className="field">
          <label>HCP Name</label>
          <input
            placeholder="Search or select HCP..."
            value={form.hcp_name}
            onChange={set('hcp_name')}
            required
          />
        </div>
        <div className="field">
          <label>Interaction Type</label>
          <select value={form.interaction_type} onChange={set('interaction_type')}>
            <option>Meeting</option>
            <option>Call</option>
            <option>Email</option>
            <option>Conference</option>
          </select>
        </div>
      </div>

      <div className="field-row">
        <div className="field">
          <label>Date</label>
          <input type="date" value={form.date} onChange={set('date')} />
        </div>
        <div className="field">
          <label>Time</label>
          <input type="time" value={form.time} onChange={set('time')} />
        </div>
      </div>

      <div className="field" style={{ marginBottom: 16 }}>
        <label>Attendees</label>
        <input
          placeholder="Enter names or search..."
          value={form.attendees}
          onChange={set('attendees')}
        />
      </div>

      <div className="field" style={{ marginBottom: 16 }}>
        <label>Topics Discussed</label>
        <textarea
          placeholder="Enter key discussion points..."
          value={form.topics_discussed}
          onChange={set('topics_discussed')}
        />
      </div>

      <div className="subcard">
        <div>
          <div className="subcard-title">Materials Shared</div>
          <div className="subcard-empty">
            {form.materials_shared || 'No materials added.'}
          </div>
        </div>
        <button
          type="button"
          className="btn-secondary"
          onClick={() =>
            dispatch(
              updateField({
                field: 'materials_shared',
                value: prompt('Materials shared:') || form.materials_shared,
              })
            )
          }
        >
          Search/Add
        </button>
      </div>

      <div className="subcard">
        <div>
          <div className="subcard-title">Samples Distributed</div>
          <div className="subcard-empty">
            {form.samples_distributed || 'No samples added.'}
          </div>
        </div>
        <button
          type="button"
          className="btn-secondary"
          onClick={() =>
            dispatch(
              updateField({
                field: 'samples_distributed',
                value: prompt('Samples distributed:') || form.samples_distributed,
              })
            )
          }
        >
          Add Sample
        </button>
      </div>

      <div className="field" style={{ marginBottom: 16 }}>
        <label>Observed/Inferred HCP Sentiment</label>
        <div className="sentiment-row">
          {['Positive', 'Neutral', 'Negative'].map((option) => (
            <label key={option}>
              <input
                type="radio"
                name="sentiment"
                value={option}
                checked={form.sentiment === option}
                onChange={set('sentiment')}
              />
              {option}
            </label>
          ))}
        </div>
      </div>

      <div className="field" style={{ marginBottom: 16 }}>
        <label>Outcomes</label>
        <textarea
          placeholder="Key outcomes or agreements..."
          value={form.outcomes}
          onChange={set('outcomes')}
        />
      </div>

      <div className="field">
        <label>Follow-up Actions</label>
        <textarea
          placeholder="Enter next steps or tasks..."
          value={form.follow_up_actions}
          onChange={set('follow_up_actions')}
        />
      </div>

      <div className="form-footer">
        <button type="submit" className="btn-primary" disabled={status === 'saving'}>
          {status === 'saving' ? 'Saving...' : 'Save Interaction'}
        </button>
      </div>
    </form>
  )
}
