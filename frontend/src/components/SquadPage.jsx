// ═══════════════════════════════════════════════════════
//  components/SquadPage.jsx  —  Velverse AI
//  AI chat wired to backend /api/ai/chat
//  Falls back to direct Flowise when backend unavailable
// ═══════════════════════════════════════════════════════
import { useState, useRef, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { aiAPI } from '../api/api'
import DownloadZip from './DownloadZip'
import '../styles/Squad.css'

const initMsg = (name) => [{
  role: 'agent',
  text: `Hello! I'm the ${name} agent — powered by Flowise AI. Describe your task or ask me anything. I'm ready to help you build, design, or strategise.`,
  time: new Date().toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'})
}]

// Direct Flowise fallback (when backend not available)
async function callFlowiseDirect(endpoint, question) {
  if (!endpoint || endpoint.includes('REPLACE_')) {
    const replies = [
      `Great question! For this task I would recommend starting with a clear component architecture. Here's my detailed approach...`,
      `Based on your requirements, I'll break this down into three phases: planning, implementation, and testing. Let me walk you through each one...`,
      `This is a solid use case. The key considerations are scalability, maintainability, and user experience. Here's what I'd suggest...`,
    ]
    return replies[Math.floor(Math.random() * replies.length)] + ' *(Simulation mode — configure Flowise endpoint for live AI)*'
  }
  const r = await fetch(endpoint, {
    method: 'POST', headers: {'Content-Type':'application/json'},
    body: JSON.stringify({ question })
  })
  const d = await r.json()
  return d.text || d.answer || d.result || 'AI response received.'
}

export default function SquadPage({ name, desc, icon, squadKey, taskTypes=[], outputs=[] }) {
  const { isLoggedIn, useBackend, FLOWISE_ENDPOINTS } = useAuth()
  const [messages, setMessages] = useState(() => initMsg(name))
  const [input,    setInput   ] = useState('')
  const [typing,   setTyping  ] = useState(false)
  const [task,     setTask    ] = useState({ type:'', priority:'medium', deadline:'', notes:'' })
  const [sessionId] = useState(() => `vv_${Date.now()}`)
  const bottomRef = useRef(null)

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior:'smooth' }) }, [messages, typing])

  const addMsg = (role, text) => {
    const time = new Date().toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})
    setMessages(m => [...m, { role, text, time }])
  }

  const sendMsg = async (text) => {
    if (!text.trim() || typing) return
    addMsg('user', text)
    setInput('')
    setTyping(true)
    try {
      let aiText
      if (useBackend) {
        const res = await aiAPI.chat({ agentType: squadKey, message: text, sessionId })
        aiText = res.response
      } else {
        aiText = await callFlowiseDirect(FLOWISE_ENDPOINTS[squadKey], text)
      }
      addMsg('agent', aiText)
    } catch (err) {
      try {
        // Backend failed — try direct Flowise
        const aiText = await callFlowiseDirect(FLOWISE_ENDPOINTS[squadKey], text)
        addMsg('agent', aiText)
      } catch {
        addMsg('agent', `Sorry, I'm having trouble connecting. Please check your configuration. (${err.message || 'Network error'})`)
      }
    } finally {
      setTyping(false)
    }
  }

  const handleKey = e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMsg(input) } }

  const submitTask = () => {
    if (!task.type) return
    const msg = `New task — Type: ${task.type} | Priority: ${task.priority}${task.deadline ? ` | Deadline: ${task.deadline}` : ''}${task.notes ? `\n\nDetails: ${task.notes}` : ''}`
    sendMsg(msg)
    setTask({ type:'', priority:'medium', deadline:'', notes:'' })
  }

  if (!isLoggedIn) return (
    <div className="squad-locked">
      <div className="squad-locked-inner">
        <i className="fas fa-lock" style={{fontSize:'2.5rem',color:'var(--accent)',marginBottom:'1rem'}} />
        <h2>Sign in to access {name}</h2>
        <p>Create a free account to start using all 5 AI squads.</p>
        <Link to="/login" className="btn-primary">Get Access Free →</Link>
      </div>
    </div>
  )

  return (
    <div className="squad-page">
      {/* Header */}
      <div className="squad-header">
        <div className="squad-header-left">
          <div className="squad-icon"><i className={`fas ${icon}`} /></div>
          <div>
            <h1 className="squad-name">{name}</h1>
            <p className="squad-desc">{desc}</p>
          </div>
        </div>
        <div style={{display:'flex',gap:'0.6rem',alignItems:'center'}}>
          {!useBackend && (
            <span style={{fontSize:'0.72rem',color:'var(--accent)',background:'rgba(99,102,241,0.1)',padding:'0.25rem 0.6rem',borderRadius:'5px'}}>
              Demo Mode
            </span>
          )}
          <div className="squad-status-badge"><span className="squad-dot" /> Online</div>
        </div>
      </div>

      <div className="squad-body">
        {/* Task panel */}
        <div className="squad-task-panel">
          <h3 className="panel-title"><i className="fas fa-plus-circle" /> New Task</h3>
          <div className="squad-form">
            <label className="form-label">Task Type</label>
            <select className="form-input" value={task.type} onChange={e => setTask(t => ({...t,type:e.target.value}))}>
              <option value="">Select task type…</option>
              {taskTypes.map(t => <option key={t} value={t}>{t}</option>)}
            </select>
            <label className="form-label" style={{marginTop:'0.75rem'}}>Priority</label>
            <select className="form-input" value={task.priority} onChange={e => setTask(t => ({...t,priority:e.target.value}))}>
              {['low','medium','high','critical'].map(p => <option key={p} value={p}>{p.charAt(0).toUpperCase()+p.slice(1)}</option>)}
            </select>
            <label className="form-label" style={{marginTop:'0.75rem'}}>Deadline</label>
            <input type="date" className="form-input" value={task.deadline} onChange={e => setTask(t => ({...t,deadline:e.target.value}))} />
            <label className="form-label" style={{marginTop:'0.75rem'}}>Details</label>
            <textarea className="form-input" rows={3} placeholder="Describe your task in detail…"
              value={task.notes} onChange={e => setTask(t => ({...t,notes:e.target.value}))} />
            <button className="btn-primary squad-submit-btn" onClick={submitTask} disabled={!task.type}>
              <i className="fas fa-paper-plane" /> Submit Task
            </button>
          </div>
          {outputs.length > 0 && (
            <div style={{marginTop:'1.5rem'}}>
              <h3 className="panel-title"><i className="fas fa-download" /> Sample Outputs</h3>
              {outputs.map((o,i) => (
                <div key={i} className="squad-output-item">
                  <span className="output-badge">{o.type}</span>
                  <span className="output-title">{o.title}</span>
                </div>
              ))}
            </div>
          )}

          {/* ── Download Project ZIP ───────────────── */}
          <div style={{marginTop:'1.5rem'}}>
            <h3 className="panel-title"><i className="fas fa-file-zipper" /> Download Code</h3>
            <DownloadZip
              sessionId={sessionId}
              agentType={squadKey}
              projectName={`velverse-${squadKey}-project`}
            />
          </div>
        </div>

        {/* Chat */}
        <div className="squad-chat-panel">
          <div className="chat-messages">
            {messages.map((m,i) => (
              <div key={i} className={`chat-msg ${m.role}`}>
                {m.role === 'agent' && <div className="chat-avatar"><i className={`fas ${icon}`} /></div>}
                <div className="chat-bubble">
                  <p style={{whiteSpace:'pre-wrap'}}>{m.text}</p>
                  <span className="chat-time">{m.time}</span>
                </div>
              </div>
            ))}
            {typing && (
              <div className="chat-msg agent">
                <div className="chat-avatar"><i className={`fas ${icon}`} /></div>
                <div className="chat-bubble typing-indicator"><span /><span /><span /></div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>
          <div className="chat-input-row">
            <textarea className="chat-input"
              placeholder={`Message ${name}… (Enter to send, Shift+Enter for new line)`}
              value={input} onChange={e => setInput(e.target.value)} onKeyDown={handleKey} rows={1} />
            <button className="chat-send-btn" onClick={() => sendMsg(input)} disabled={!input.trim()||typing}>
              <i className="fas fa-paper-plane" />
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
