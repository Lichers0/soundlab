import { useState, useRef, useCallback } from "react"

const WS_URL = "ws://localhost:4444/ws?mode=conversation&tts=true"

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

function SpeakerIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
      <path d="M13.5 4.06c0-1.336-1.616-2.005-2.56-1.06l-4.5 4.5H4.508c-1.141 0-2.318.664-2.66 1.905A9.76 9.76 0 0 0 1.5 12c0 .898.121 1.768.35 2.595.341 1.24 1.518 1.905 2.659 1.905h1.93l4.5 4.5c.945.945 2.561.276 2.561-1.06V4.06Z" />
      <path d="M18.584 5.106a.75.75 0 0 1 1.06 0c3.808 3.807 3.808 9.98 0 13.788a.75.75 0 0 1-1.06-1.06 8.25 8.25 0 0 0 0-11.668.75.75 0 0 1 0-1.06Z" />
      <path d="M15.932 7.757a.75.75 0 0 1 1.061 0 6 6 0 0 1 0 8.486.75.75 0 0 1-1.06-1.061 4.5 4.5 0 0 0 0-6.364.75.75 0 0 1 0-1.06Z" />
    </svg>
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
  const [waiting, setWaiting] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [error, setError] = useState(null)

  const wsRef = useRef(null)
  const mediaRecorderRef = useRef(null)
  const streamRef = useRef(null)
  const audioChunksRef = useRef([])

  const displayText = [
    ...lines,
    ...(interimText ? [interimText] : []),
    ...(waiting ? ["..."] : []),
  ].join("\n")

  const playAudio = useCallback((chunks) => {
    if (chunks.length === 0) return

    const blob = new Blob(chunks, { type: "audio/ogg; codecs=opus" })
    const url = URL.createObjectURL(blob)
    const audio = new Audio(url)

    audio.onplay = () => setPlaying(true)
    audio.onended = () => {
      setPlaying(false)
      URL.revokeObjectURL(url)
    }
    audio.onerror = () => {
      setPlaying(false)
      URL.revokeObjectURL(url)
    }

    audio.play().catch(() => setPlaying(false))
  }, [])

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
    setWaiting(false)
    audioChunksRef.current = []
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
    ws.binaryType = "arraybuffer"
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
      // Binary message = audio chunk
      if (e.data instanceof ArrayBuffer) {
        audioChunksRef.current.push(e.data)
        return
      }

      try {
        const msg = JSON.parse(e.data)

        if (msg.type === "transcript") {
          if (msg.is_final) {
            setLines((prev) => [...prev, msg.text])
            setInterimText("")
          } else {
            setInterimText(msg.text)
          }
        } else if (msg.type === "utterance_complete") {
          setInterimText("")
          setWaiting(true)
        } else if (msg.type === "response_text") {
          setWaiting(false)
          setLines((prev) => [...prev, `→ ${msg.text}`])
        } else if (msg.type === "response_end") {
          // Play collected audio
          const chunks = audioChunksRef.current
          audioChunksRef.current = []
          playAudio(chunks)
        } else if (msg.type === "error") {
          setWaiting(false)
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
  }, [stop, recording, playAudio])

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
          <div className="flex items-center gap-3">
            {playing && (
              <span className="text-green-400 animate-pulse" title="Playing audio">
                <SpeakerIcon />
              </span>
            )}
            <ConnectionIndicator status={connStatus} />
          </div>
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
