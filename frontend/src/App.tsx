import { Routes, Route } from 'react-router-dom'
import Layout from './components/Layout'
import DatasetList from './pages/DatasetList'
import DatasetDetail from './pages/DatasetDetail'
import Workbench from './pages/Workbench'
import NotFound from './pages/NotFound'

function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<DatasetList />} />
        <Route path="/datasets/:id" element={<DatasetDetail />} />
        <Route path="/workbench/:datasetId/:itemId" element={<Workbench />} />
      </Route>
      <Route path="*" element={<NotFound />} />
    </Routes>
  )
}

export default App
