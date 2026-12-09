import { useCallback, useEffect, useRef, useState } from 'react'

interface SpeechRecognitionAlternativeLike {
  transcript: string
}

interface SpeechRecognitionResultLike {
  isFinal: boolean
  0: SpeechRecognitionAlternativeLike
}

interface SpeechRecognitionEventLike {
  resultIndex: number
  results: ArrayLike<SpeechRecognitionResultLike>
}

interface SpeechRecognitionErrorEventLike {
  error: string
}

interface SpeechRecognitionLike {
  lang: string
  continuous: boolean
  interimResults: boolean
  onresult: ((event: SpeechRecognitionEventLike) => void) | null
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike

function getSpeechRecognitionCtor(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') return null
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor
    webkitSpeechRecognition?: SpeechRecognitionConstructor
  }
  return w.SpeechRecognition || w.webkitSpeechRecognition || null
}

export interface UseSpeechDictationOptions {
  lang?: string
  onFinalTranscript: (text: string) => void
}

export function useSpeechDictation({
  lang = 'pt-BR',
  onFinalTranscript,
}: UseSpeechDictationOptions) {
  const ctor = getSpeechRecognitionCtor()
  const supported = Boolean(ctor)

  const [listening, setListening] = useState(false)
  const [interimText, setInterimText] = useState('')
  const [error, setError] = useState<string | null>(null)

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null)
  const interimRef = useRef('')
  const onFinalRef = useRef(onFinalTranscript)
  onFinalRef.current = onFinalTranscript

  const flushInterim = useCallback(() => {
    const pending = interimRef.current.trim()
    if (pending) {
      interimRef.current = ''
      setInterimText('')
      onFinalRef.current(pending)
    }
  }, [])

  const stop = useCallback(() => {
    try {
      recognitionRef.current?.stop()
    } catch {
      // ignore if already stopped
    }
    recognitionRef.current = null
    flushInterim()
    setListening(false)
    setInterimText('')
  }, [flushInterim])

  const start = useCallback(() => {
    const RecognitionCtor = getSpeechRecognitionCtor()
    if (!RecognitionCtor) return

    stop()
    setError(null)

    const recognition = new RecognitionCtor()
    recognition.lang = lang
    recognition.continuous = true
    recognition.interimResults = true

    recognition.onresult = (event) => {
      let interim = ''
      let finalChunk = ''

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i]
        const transcript = result[0]?.transcript || ''
        if (result.isFinal) {
          finalChunk += `${transcript} `
        } else {
          interim += transcript
        }
      }

      const cleanInterim = interim.trim()
      interimRef.current = cleanInterim
      setInterimText(cleanInterim)

      const cleanFinal = finalChunk.trim()
      if (cleanFinal) {
        interimRef.current = ''
        setInterimText('')
        onFinalRef.current(cleanFinal)
      }
    }

    recognition.onerror = (ev) => {
      if (ev.error !== 'aborted' && ev.error !== 'no-speech') {
        setError(ev.error)
      }
      flushInterim()
      setListening(false)
      setInterimText('')
    }

    recognition.onend = () => {
      recognitionRef.current = null
      flushInterim()
      setListening(false)
      setInterimText('')
    }

    recognitionRef.current = recognition
    try {
      recognition.start()
      setListening(true)
    } catch {
      recognitionRef.current = null
      setListening(false)
    }
  }, [lang, stop])

  const toggle = useCallback(() => {
    if (listening) {
      stop()
    } else {
      start()
    }
  }, [listening, start, stop])

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop()
      } catch {
        // ignore
      }
    }
  }, [])

  return {
    supported,
    listening,
    interimText,
    error,
    start,
    stop,
    toggle,
  }
}
