import { BrowserRouter, Route, Routes } from 'react-router-dom'
import Index from './Login Page/Index.jsx'
import Register from './Register Page/Register.jsx'
import UserPage from './User/User Page/UserPage.jsx'
import ProfilePage from './User/Profile Page/ProfilePage.jsx'

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Index />} />
        <Route path="/register" element={<Register />} />
        <Route path="/user" element={<UserPage />} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="*" element={<Index />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App
