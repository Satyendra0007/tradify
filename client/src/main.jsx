import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import './index.css'
import App from './App.jsx'
import { AuthProvider } from './context/AuthContext.jsx'
import { SocketProvider } from './context/SocketContext.jsx'
import { CallProvider } from './context/CallContext.jsx'
import IncomingCallModal from './components/call/IncomingCallModal.jsx'
import ActiveCallOverlay from './components/call/ActiveCallOverlay.jsx'

createRoot(document.getElementById('root')).render(
  <HashRouter>
    <AuthProvider>
      <SocketProvider>
        <CallProvider>
          {/* Global call UI — rendered above all app content */}
          <IncomingCallModal />
          <ActiveCallOverlay />
          <App />
        </CallProvider>
      </SocketProvider>
    </AuthProvider>
  </HashRouter>,
)
