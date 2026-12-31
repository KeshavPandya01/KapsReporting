import { createRoot } from 'react-dom/client'
import { Widget } from '../src/widget/Widget.tsx'
import '@fontsource/ibm-plex-mono/latin-600.css'
import '@fontsource/ibm-plex-sans/latin-400.css'
import '@fontsource/ibm-plex-sans/latin-500.css'
import '@fontsource/ibm-plex-sans/latin-600.css'
import '../src/styles.css'
import '../src/widget/widget.css'

createRoot(document.getElementById('root')!).render(<Widget />)
