import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { RootLayout } from '@/layouts/RootLayout'
import Home from '@/pages/Home'
import Library from '@/pages/Library'
import Workspace from '@/pages/Workspace'
import { AuthProvider } from '@/context/AuthContext'
import { ChatUIProvider } from '@/context/ChatUIContext'

function App() {
  return (
    <AuthProvider>
      <ChatUIProvider>
        <BrowserRouter>
          <Routes>
            <Route element={<RootLayout />}>
              <Route path="/" element={<Home />} />
              <Route path="/library" element={<Library />} />
              <Route path="/paper/:id" element={<Workspace />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </ChatUIProvider>
    </AuthProvider>
  )
}

export default App
