import { Fragment } from 'react';
import { Routes, Route, useLocation, useNavigate, useParams } from 'react-router-dom';

import Header from './components/Header';
import Hero from './components/Hero';
import USPCarousel from './components/USPCarousel';
import Sectors from './components/Sectors';
import About from './components/About';
import HowItWorks from './components/HowItWorks';
import TechStack from './components/TechStack';
import ProjectShowcase from './components/ProjectShowcase';
import Masterclasses from './components/Masterclasses';
import FutureTech from './components/FutureTech';
import ContactCard from './components/ContactCard';
import Footer from './components/Footer';
import Blogs from './components/Blogs';
import BlogPost from './components/BlogPost';
import PrivacyPolicy from './components/PrivacyPolicy';

// Lightweight page components for grouping sections
const HomePage = () => (
  <Fragment>
    <Hero />
    <USPCarousel />
    <HowItWorks />
    <FutureTech />
  </Fragment>
);

const ServicesPage = () => (
  <Fragment>
    <Sectors />
    <TechStack />
    <ProjectShowcase />
  </Fragment>
);

// Route wrapper for BlogPost that reads the id param
const BlogPostRoute = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  if (!id) return null;
  return <BlogPost postId={id} onBack={() => navigate('/blog')} />;
};

function App() {
  const location = useLocation();
  const navigate = useNavigate();

  // Derive the active tab from the current path
  const pathname = location.pathname.toLowerCase();
  let activeTab: string = 'home';
  if (pathname.startsWith('/about')) activeTab = 'about';
  else if (pathname.startsWith('/services')) activeTab = 'services';
  else if (pathname.startsWith('/trainings')) activeTab = 'trainings';
  else if (pathname.startsWith('/contact')) activeTab = 'contact';
  else if (pathname.startsWith('/blog')) activeTab = 'blogs';

  // Map tabs to routes
  const setActiveTab = (tab: string) => {
    switch (tab) {
      case 'home':
        navigate('/');
        break;
      case 'about':
        navigate('/about');
        break;
      case 'services':
        navigate('/services');
        break;
      case 'trainings':
        navigate('/trainings');
        break;
      case 'contact':
        navigate('/contact');
        break;
      case 'blogs':
        navigate('/blog');
        break;
      default:
        navigate('/');
    }
  };

  const handleBlogPostClick = (postId: string) => {
    navigate(`/blog/${encodeURIComponent(postId)}`);
  };

  return (
    <div className="min-h-screen bg-white">
      <Header activeTab={activeTab} setActiveTab={setActiveTab} />

      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/about" element={<About />} />
        <Route path="/services" element={<ServicesPage />} />
        <Route path="/trainings" element={<Masterclasses />} />
        <Route path="/contact" element={<ContactCard />} />

        {/* Blogs list and detail routes */}
        <Route path="/blog" element={<Blogs onPostClick={handleBlogPostClick} />} />
        <Route path="/blog/:id" element={<BlogPostRoute />} />

        {/* Privacy policy */}
        <Route path="/privacy-policy" element={<PrivacyPolicy />} />

        {/* Fallback to home */}
        <Route path="*" element={<HomePage />} />
      </Routes>

      <Footer onPrivacyPolicyClick={() => navigate('/privacy-policy')} />
    </div>
  );
}

export default App;
