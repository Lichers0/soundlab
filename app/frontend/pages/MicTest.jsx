import { useState, useRef, useCallback } from "react"

const WS_URL = "ws://localhost:4444/ws"

function ConnectionIndicator({ status }) {
  const config = {
    disconnected: { color: "bg-zinc-600", label: "Disconnected" },
    connecting: { color: "bg-yellow-500 animate-pulse", label: "Connecting..." },
    connected: { color: "bg-green-500", label: "Connected" },
    error: { color: "bg-red-500", label: "Error" },
  }
  const { color, label } = config[status] || config.disconnected

  return (
    <div className="flex items-center gap-2">
      <span className={`inline-block w-3 h-3 rounded-full ${color}`} />
      <span className="text-sm text-zinc-400">{label}</span>
    </div>
  )
}

function MicButton({ active, onClick, disabled }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`
        w-16 h-16 rounded-full flex items-center justify-center transition-colors cursor-pointer
        ${active
          ? "bg-red-600 hover:bg-red-700 text-white"
          : "bg-zinc-700 hover:bg-zinc-600 text-zinc-300"
        }
        disabled:opacity-40 disabled:cursor-not-allowed
      `}
      title={active ? "Stop recording" : "Start recording"}
    >
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-7 h-7">
        {active ? (
          <rect x="6" y="6" width="12" height="12" rx="2" />
        ) : (
          <>
            <path d="M12 1a4 4 0 0 0-4 4v7a4 4 0 0 0 8 0V5a4 4 0 0 0-4-4Z" />
            <path d="M6 11a1 1 0 0 0-2 0 8 8 0 0 0 7 7.93V21H8a1 1 0 1 0 0 2h8a1 1 0 1 0 0-2h-3v-2.07A8 8 0 0 0 20 11a1 1 0 1 0-2 0 6 6 0 0 1-12 0Z" />
          </>
        )}
      </svg>
    </button>
  )
}

export default function MicTest() {
  const [lines, setLines] = useState([])
  const [interimText, setInterimText] = useState("")
  const [recording, setRecording] = useState(false)
  const [connStatus, setConnStatus] = useState("disconnected")
  const [error, setError] = useState(null)

  const wsRef = useRef(null)
  const mediaRecorderRef = useRef(null)
  const streamRef = useRef(null)

  const displayText = [...lines, ...(interimText ? [interimText] : [])].join("\n")

  const stop = useCallback(() => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop()
    }
    mediaRecorderRef.current = null

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop())
      streamRef.current = null
    }

    if (wsRef.current) {
      wsRef.current.close()
      wsRef.current = null
    }

    setRecording(false)
    setConnStatus("disconnected")
    setInterimText("")
  }, [])

  const start = useCallback(async () => {
    setError(null)

    let stream
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    } catch (err) {
      setError("Microphone access denied")
      return
    }
    streamRef.current = stream

    setConnStatus("connecting")

    const ws = new WebSocket(WS_URL)
    wsRef.current = ws

    ws.onopen = () => {
      setConnStatus("connected")
      setRecording(true)

      const recorder = new MediaRecorder(stream, { mimeType: "audio/webm;codecs=opus" })
      mediaRecorderRef.current = recorder

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0 && ws.readyState === WebSocket.OPEN) {
          ws.send(e.data)
        }
      }

      recorder.start(250)
    }

    ws.onmessage = (e) => {
      try {
        const msg = JSON.parse(e.data)

        if (msg.type === "transcript") {
          if (msg.is_final) {
            setLines((prev) => [...prev, msg.text])
            setInterimText("")
          } else {
            setInterimText(msg.text)
          }
        } else if (msg.type === "error") {
          setError(msg.message)
          stop()
        }
      } catch {
        // ignore non-JSON frames
      }
    }

    ws.onerror = () => {
      setError("WebSocket connection failed")
      stop()
    }

    ws.onclose = () => {
      if (recording) stop()
    }
  }, [stop, recording])

  const toggle = useCallback(() => {
    if (recording) {
      stop()
    } else {
      start()
    }
  }, [recording, start, stop])

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-zinc-950 p-6">
      <div className="w-full max-w-2xl flex flex-col gap-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold text-white">Mic Test</h1>
          <ConnectionIndicator status={connStatus} />
        </div>

        <textarea
          readOnly
          value={displayText}
          placeholder="Transcription will appear here..."
          className="w-full h-96 bg-zinc-900 text-zinc-100 border border-zinc-700 rounded-lg p-4 resize-none focus:outline-none focus:border-zinc-500 placeholder-zinc-600 font-mono text-sm leading-relaxed"
        />

        {error && (
          <p className="text-red-400 text-sm text-center">❗ {error}</p>
        )}

        <div className="flex justify-center">
          <MicButton active={recording} onClick={toggle} />
        </div>
      </div>
    </div>
  )
}
