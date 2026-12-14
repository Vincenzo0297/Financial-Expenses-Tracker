import { BrowserRouter, Route, Routes } from 'react-router-dom'
import Index from './Login Page/Index.jsx'
import Register from './Register Page/Register.jsx'
import UserPage from './User/User Page/UserPage.jsx'
import ProfilePage from './User/Profile Page/ProfilePage.jsx'
import CalendarPage from './User/Calendar/CalendarPage.jsx'
import WishlistPage from './User/Wishlist/WishlistPage.jsx'
import TravelPlannerPage from './User/Travel Planner/TravelPlannerPage.jsx'
import RegionPage from './User/Region/RegionPage.jsx'
import ActivityPage from './User/Activity/ActivityPage.jsx'
import FoodExplorerPage from './User/Food Explorer/FoodExplorerPage.jsx'

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Index />} />
        <Route path="/register" element={<Register />} />
        <Route path="/user" element={<UserPage />} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/calendar" element={<CalendarPage />} />
        <Route path="/wishlist" element={<WishlistPage />} />
        <Route path="/Travel" element={<TravelPlannerPage />} />
        <Route path="/regions" element={<RegionPage />} />
        <Route path="/activity" element={<ActivityPage />} />
        <Route path="/food-explorer" element={<FoodExplorerPage />} />
        <Route path="*" element={<Index />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App
