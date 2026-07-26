import React, { useState, useEffect, useRef, useMemo } from 'react';
import { motion, AnimatePresence, useScroll, useTransform, useSpring } from 'framer-motion';
import { 
  ShoppingBag, Heart, Search, Menu, X, ChevronRight, Star, 
  Instagram, MapPin, Mail, Phone, Upload, CheckCircle, 
  Lock, LayoutDashboard, Package, Settings as SettingsIcon, Image as ImageIcon,
  Edit, Trash2, Plus, LogOut, ArrowLeft
} from 'lucide-react';
import { 
  initializeApp 
} from 'firebase/app';
import { 
  getAuth, signInAnonymously, signInWithCustomToken, onAuthStateChanged,
  signOut
} from 'firebase/auth';
import { 
  getFirestore, collection, doc, setDoc, getDoc, onSnapshot, 
  addDoc, updateDoc, deleteDoc, serverTimestamp 
} from 'firebase/firestore';

// --- FIREBASE SETUP ---
const firebaseConfig = typeof __firebase_config !== 'undefined' ? JSON.parse(__firebase_config) : {};
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const appId = typeof __app_id !== 'undefined' ? __app_id : 'golden-hand-app';

// --- INITIAL DATA SEED WITH STRUCTURED ASSET PATHS ---
const INITIAL_PRODUCTS = [
  { 
    id: 'v8-p1', 
    name: 'Handmade Evil Eye Dream Catcher', 
    price: 450, 
    category: 'Dream Catchers', 
    status: 'In Stock', 
    description: 'Protect your space with positive energy. Premium quality handmade evil eye dream catcher with natural feathers.', 
    image: '/products/dream-catcher.png' 
  },
  { 
    id: 'v8-p2', 
    name: 'Decorative Mini Cart', 
    price: 600, 
    category: 'Home Decor', 
    status: 'In Stock', 
    description: 'Elegant handcrafted decorative mini cart, perfect for gifting and living room decor.', 
    image: '/products/decorative-mini-cart.png' 
  },
  { 
    id: 'v8-p3', 
    name: 'Handmade Mini Wall Decor', 
    price: 350, 
    category: 'Wall Decor', 
    status: 'In Stock', 
    description: 'Nature-inspired hand-painted mini wall decor made with eco-friendly materials.', 
    image: '/products/mini-wall-decor.png' 
  },
  { 
    id: 'v8-p4', 
    name: 'Handcrafted Wall Decor Hanging', 
    price: 550, 
    category: 'Wall Decor', 
    status: 'In Stock', 
    description: 'A perfect blend of rustic charm and modern minimalism. Sturdy, durable, and crafted by skilled hands.', 
    image: '/products/wall-decor.png' 
  },
  { 
    id: 'v8-p5', 
    name: 'Round Wall Painting', 
    price: 70, 
    category: 'Wall Decor', 
    status: 'In Stock', 
    description: 'A minimalist round wall painting adding warmth to your space.', 
    image: '/products/round-painting.png' 
  }
];

const DEFAULT_SETTINGS = {
  upiId: 'deepanshu9650@fam',
  upiQrUrl: '/qr-code.jpeg',
  whatsapp: '+910000000000',
  instagram: '@goldenhand',
  email: 'hello@goldenhand.com',
  logoUrl: '/logo.png',
  categories: ['Dream Catchers', 'Home Decor', 'Wall Decor']
};

// --- UTILS ---
const formatPrice = (price) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(price);

const calculateShipping = (subtotal, state) => {
  if (subtotal >= 999) return 0; // Free shipping above ₹999
  if (!state) return 99;
  const s = state.trim().toLowerCase();
  // Location based shipping fees for orders below ₹999
  if (s === 'delhi' || s === 'ncr' || s === 'haryana' || s === 'uttar pradesh') return 50;
  return 99;
};

const resizeImage = (file, maxWidth = 800) => {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (event) => {
      const img = new Image();
      img.src = event.target.result;
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const scale = Math.min(maxWidth / img.width, 1);
        canvas.width = img.width * scale;
        canvas.height = img.height * scale;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.7));
      };
    };
  });
};

// --- MAIN APP COMPONENT ---
export default function App() {
  const [user, setUser] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [view, setView] = useState('home');
  const [products, setProducts] = useState([]);
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [cart, setCart] = useState([]);
  const [activeProduct, setActiveProduct] = useState(null);
  const [loading, setLoading] = useState(true);

  // Auth Effect & Persistent Custom Session State
  useEffect(() => {
    const initAuth = async () => {
      try {
        if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
          await signInWithCustomToken(auth, __initial_auth_token);
        } else {
          await signInAnonymously(auth);
        }
      } catch (err) {
        console.error("Auth error:", err);
      }
    };
    initAuth();

    const savedUser = localStorage.getItem('golden_hand_user');
    if (savedUser) {
      const parsed = JSON.parse(savedUser);
      setUser(parsed);
      setIsAdmin(parsed.email?.toLowerCase() === 'deepanshudharra549@gmail.com');
    }

    const unsubscribe = onAuthStateChanged(auth, (u) => {
      if (!savedUser && u) {
        setUser(u);
      }
    });
    return () => unsubscribe();
  }, []);

  const handleCustomLogin = (email, name) => {
    const userData = { email, name: name || email.split('@')[0], isAnonymous: false };
    localStorage.setItem('golden_hand_user', JSON.stringify(userData));
    setUser(userData);
    setIsAdmin(email.toLowerCase() === 'deepanshudharra549@gmail.com');
    alert(`Welcome back, ${userData.name}!`);
    setView('home');
  };

  const handleCustomLogout = () => {
    localStorage.removeItem('golden_hand_user');
    setUser(null);
    setIsAdmin(false);
    alert("Logged out successfully.");
    setView('home');
  };

  // Data Fetching Effect with Auth Guard
  useEffect(() => {
    const unsubscribeAuth = onAuthStateChanged(auth, async (authUser) => {
      if (!authUser) {
        try {
          if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
            await signInWithCustomToken(auth, __initial_auth_token);
          } else {
            await signInAnonymously(auth);
          }
        } catch (e) {
          console.error("Authentication failed", e);
        }
      }

      const publicDataRef = collection(db, 'artifacts', appId, 'public', 'data', 'products');
      const settingsRef = doc(db, 'artifacts', appId, 'public', 'data', 'settings', 'global-v10');

      const initData = async () => {
        try {
          const settingsSnap = await getDoc(settingsRef);
          if (!settingsSnap.exists()) {
            await setDoc(settingsRef, DEFAULT_SETTINGS);
          }
        } catch(err) {
          console.error("Error initializing settings:", err);
        }
      };
      initData();

      const unsubSettings = onSnapshot(settingsRef, (docSnap) => {
        if (docSnap.exists()) setSettings(docSnap.data());
      }, (err) => console.error("Settings listener error:", err));

      const unsubProducts = onSnapshot(publicDataRef, (snapshot) => {
        try {
          if (snapshot.empty) {
            INITIAL_PRODUCTS.forEach(async (p) => {
              await setDoc(doc(publicDataRef, p.id), p);
            });
          } else {
            snapshot.docs.forEach(async (d) => {
               if (!d.id.startsWith('v8-')) {
                   await deleteDoc(doc(publicDataRef, d.id));
               }
            });

            const existingIds = snapshot.docs.map(d => d.id);
            const missingProducts = INITIAL_PRODUCTS.filter(p => !existingIds.includes(p.id));
            missingProducts.forEach(async (p) => {
              await setDoc(doc(publicDataRef, p.id), p);
            });

            const prodData = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
            setProducts(prodData.filter(p => p.id.startsWith('v8-')));
          }
        } catch(err) {
           console.error("Product seeding error:", err);
        } finally {
          setLoading(false);
        }
      }, (err) => {
        console.error("Products listener error:", err);
        setLoading(false);
      });

      return () => {
        unsubSettings();
        unsubProducts();
      };
    });

    return () => unsubscribeAuth();
  }, []);

  const addToCart = (product, quantity = 1) => {
    setCart(prev => {
      const existing = prev.find(item => item.id === product.id);
      if (existing) {
        return prev.map(item => item.id === product.id ? { ...item, quantity: item.quantity + quantity } : item);
      }
      return [...prev, { ...product, quantity }];
    });
    alert(`Added ${product.name} to cart!`);
  };

  const removeFromCart = (id) => {
    setCart(prev => prev.filter(item => item.id !== id));
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FDFBF7]">
        <motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 1, ease: "linear" }} className="w-12 h-12 border-4 border-[#D4AF37] border-t-transparent rounded-full" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FDFBF7] text-[#4A4036] font-sans selection:bg-[#D4AF37] selection:text-white overflow-x-hidden">
      <Navbar cartCount={cart.reduce((a, b) => a + b.quantity, 0)} setView={setView} settings={settings} user={user} isAdmin={isAdmin} onLogout={handleCustomLogout} />
      
      <main className="pt-20 min-h-[calc(100vh-300px)]">
        <AnimatePresence mode="wait">
          {view === 'home' && <HomeView key="home" setView={setView} products={products} setActiveProduct={setActiveProduct} settings={settings} />}
          {view === 'shop' && <ShopView key="shop" products={products} setView={setView} setActiveProduct={setActiveProduct} addToCart={addToCart} settings={settings} />}
          {view === 'product' && activeProduct && <ProductDetailView key="product" product={activeProduct} setView={setView} addToCart={addToCart} />}
          {view === 'cart' && <CartView key="cart" cart={cart} removeFromCart={removeFromCart} setView={setView} user={user} />}
          {view === 'checkout' && <CheckoutView key="checkout" cart={cart} settings={settings} user={user} setView={setView} setCart={setCart} />}
          {view === 'customer-login' && <CustomerLoginView key="customer-login" setView={setView} onLogin={handleCustomLogin} />}
          {view === 'admin' && isAdmin && <AdminDashboard key="admin" products={products} settings={settings} user={user} setView={setView} />}
        </AnimatePresence>
      </main>

      <Footer setView={setView} settings={settings} isAdmin={isAdmin} />
    </div>
  );
}

// --- COMPONENTS ---

function Navbar({ cartCount, setView, settings, user, isAdmin, onLogout }) {
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenu, setMobileMenu] = useState(false);

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 50);
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  return (
    <nav className={`fixed w-full z-50 transition-all duration-500 ${scrolled ? 'bg-[#FDFBF7]/90 backdrop-blur-xl shadow-sm py-4' : 'bg-transparent py-6'}`}>
      <div className="max-w-7xl mx-auto px-6 md:px-12 flex justify-between items-center">
        <div className="cursor-pointer flex items-center space-x-2" onClick={() => setView('home')}>
          {settings.logoUrl ? (
            <img src={settings.logoUrl} alt="Golden Hand" className="h-10 object-contain" />
          ) : (
            <h1 className="text-2xl md:text-3xl font-serif font-bold text-[#4A4036] tracking-wide">
              Golden <span className="text-[#D4AF37]">Hand</span>
            </h1>
          )}
        </div>

        <div className="hidden md:flex items-center space-x-8">
          {['Home', 'Shop', 'Categories', 'About'].map((item) => (
            <button key={item} onClick={() => setView(item.toLowerCase() === 'home' ? 'home' : 'shop')} className="text-sm uppercase tracking-widest font-medium hover:text-[#D4AF37] transition-colors">
              {item}
            </button>
          ))}
        </div>

        <div className="flex items-center space-x-5">
          <button onClick={() => setView('shop')} className="hover:text-[#D4AF37] transition-colors"><Search size={20} /></button>
          <button className="hover:text-[#D4AF37] transition-colors"><Heart size={20} /></button>
          <button onClick={() => setView('cart')} className="relative hover:text-[#D4AF37] transition-colors">
            <ShoppingBag size={20} />
            {cartCount > 0 && (
              <span className="absolute -top-2 -right-2 bg-[#D4AF37] text-white text-[10px] w-4 h-4 rounded-full flex items-center justify-center font-bold">
                {cartCount}
              </span>
            )}
          </button>
          {user ? (
            <div className="flex items-center gap-3">
              <span className="text-xs font-semibold text-[#4A4036] hidden sm:inline">Hi, {user.name}</span>
              <button onClick={onLogout} className="text-sm font-bold text-[#7A6A53] hover:text-[#D4AF37] uppercase tracking-wider">LOGOUT</button>
            </div>
          ) : (
            <button onClick={() => setView('customer-login')} className="text-sm font-bold text-[#7A6A53] hover:text-[#D4AF37] uppercase tracking-wider">LOGIN</button>
          )}
          {isAdmin && (
            <button onClick={() => setView('admin')} className="text-[#D4AF37] hover:text-[#4A4036] flex items-center gap-1 font-bold text-sm bg-[#D4AF37]/10 px-3 py-1 rounded-full">
              <LayoutDashboard size={16} /> ADMIN
            </button>
          )}
          <button className="md:hidden" onClick={() => setMobileMenu(true)}><Menu size={24} /></button>
        </div>
      </div>
    </nav>
  );
}

function HeroDreamCatcher() {
  const [mousePosition, setMousePosition] = useState({ x: 0, y: 0 });
  const containerRef = useRef(null);

  useEffect(() => {
    const handleMouseMove = (e) => {
      if (!containerRef.current) return;
      const { left, top, width, height } = containerRef.current.getBoundingClientRect();
      const x = (e.clientX - left) / width - 0.5;
      const y = (e.clientY - top) / height - 0.5;
      setMousePosition({ x, y });
    };
    window.addEventListener('mousemove', handleMouseMove);
    return () => window.removeEventListener('mousemove', handleMouseMove);
  }, []);

  const rotateX = useSpring(mousePosition.y * 20, { stiffness: 100, damping: 30 });
  const rotateY = useSpring(mousePosition.x * 20, { stiffness: 100, damping: 30 });

  return (
    <div ref={containerRef} className="relative w-full max-w-md mx-auto h-[600px] flex items-center justify-center perspective-[1000px]">
      <div className="absolute inset-0 bg-gradient-to-tr from-[#D4AF37]/20 to-transparent blur-3xl rounded-full" />
      
      <motion.div 
        style={{ rotateX, rotateY, transformStyle: 'preserve-3d' }}
        className="relative z-10 w-full h-full flex flex-col items-center justify-start pt-10"
      >
        <div className="w-0.5 h-24 bg-gradient-to-b from-[#D4AF37]/0 to-[#D4AF37] opacity-60 mb-2" />
        
        <motion.div 
          animate={{ rotate: 360 }} transition={{ duration: 60, repeat: Infinity, ease: "linear" }}
          className="w-64 h-64 rounded-full border-[6px] border-[#c0a062] relative shadow-[0_0_30px_rgba(212,175,55,0.3)] bg-[#FDFBF7]/10 backdrop-blur-sm"
          style={{ transformStyle: 'preserve-3d' }}
        >
          <div className="absolute inset-0 rounded-full border border-[#D4AF37]/30 rotate-45 scale-90" />
          <div className="absolute inset-0 rounded-full border border-[#D4AF37]/30 -rotate-45 scale-90" />
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="w-8 h-8 rounded-full bg-[#D4AF37] shadow-[0_0_15px_#D4AF37] flex items-center justify-center">
              <div className="w-4 h-4 rounded-full bg-white/80" />
            </div>
          </div>
        </motion.div>
      </motion.div>
    </div>
  );
}

function HomeView({ setView, products, setActiveProduct, settings }) {
  const featured = products.slice(0, 3);
  const categories = settings?.categories || ['Dream Catchers', 'Home Decor', 'Wall Decor'];

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <section className="relative min-h-screen flex items-center overflow-hidden bg-gradient-to-b from-[#FDFBF7] to-[#f4eee1]">
        <div className="max-w-7xl mx-auto px-6 md:px-12 grid md:grid-cols-2 gap-12 items-center relative z-10 w-full pt-20">
          <motion.div 
            initial={{ opacity: 0, y: 50 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 1, delay: 0.2 }}
            className="space-y-8"
          >
            <h1 className="text-5xl md:text-7xl font-serif font-bold leading-tight text-[#4A4036]">
              Handmade Decor <br />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#D4AF37] to-[#b38b22]">
                That Feels Alive.
              </span>
            </h1>
            <p className="text-lg md:text-xl text-[#7A6A53] max-w-lg">
              Free Shipping on orders above ₹999! Premium Handmade Dream Catchers, Wall Decor & Custom Gifts.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 pt-4">
              <button 
                onClick={() => setView('shop')}
                className="px-8 py-4 bg-[#4A4036] text-white rounded-full hover:bg-[#D4AF37] transition-all duration-300 font-medium tracking-wide shadow-lg"
              >
                Explore Collection
              </button>
            </div>
          </motion.div>
          <HeroDreamCatcher />
        </div>
      </section>

      {/* Categories Banner */}
      <section className="py-20 px-6 max-w-7xl mx-auto">
        <h2 className="text-3xl font-serif font-bold text-center mb-10">Shop by Category</h2>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-6">
          {categories.map((cat, idx) => (
            <div key={idx} onClick={() => setView('shop')} className="bg-white p-6 rounded-2xl shadow-sm border border-[#f4eee1] text-center cursor-pointer hover:border-[#D4AF37] transition-all">
              <h3 className="font-serif font-bold text-lg text-[#4A4036]">{cat}</h3>
            </div>
          ))}
        </div>
      </section>

      <section className="py-20 px-6 md:px-12 max-w-7xl mx-auto">
        <div className="text-center mb-16">
          <h2 className="text-4xl font-serif font-bold mb-4">Our Masterpieces</h2>
          <div className="w-24 h-1 bg-[#D4AF37] mx-auto rounded-full" />
        </div>
        
        <div className="grid md:grid-cols-3 gap-10">
          {featured.map((product, i) => (
            <ProductCard key={product.id} product={product} index={i} setView={setView} setActiveProduct={setActiveProduct} />
          ))}
        </div>
      </section>
    </motion.div>
  );
}

function ProductCard({ product, index = 0, setView, setActiveProduct }) {
  return (
    <motion.div 
      initial={{ opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: index * 0.1 }} viewport={{ once: true }}
      className="group relative bg-white rounded-2xl overflow-hidden shadow-sm hover:shadow-xl transition-all duration-500 border border-[#f4eee1]"
    >
      <div className="aspect-[4/5] overflow-hidden relative cursor-pointer" onClick={() => { setActiveProduct(product); setView('product'); }}>
        <img src={product.image} alt={product.name} className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110" />
      </div>
      
      <div className="p-6 relative bg-white">
        <p className="text-xs text-[#D4AF37] uppercase tracking-wider mb-2 font-medium">{product.category}</p>
        <h3 className="text-xl font-serif font-bold text-[#4A4036] mb-2">{product.name}</h3>
        <div className="flex items-center justify-between mt-4">
          <span className="text-lg font-medium text-[#7A6A53]">{formatPrice(product.price)}</span>
          <button 
            onClick={() => { setActiveProduct(product); setView('product'); }}
            className="w-10 h-10 rounded-full bg-[#f4eee1] flex items-center justify-center text-[#4A4036] group-hover:bg-[#D4AF37] group-hover:text-white transition-colors"
          >
            <Plus size={20} />
          </button>
        </div>
      </div>
    </motion.div>
  );
}

function ShopView({ products, setView, setActiveProduct, addToCart, settings }) {
  const [filter, setFilter] = useState('All');
  const categories = ['All', ...(settings?.categories || ['Dream Catchers', 'Home Decor', 'Wall Decor'])];
  const filteredProducts = filter === 'All' ? products : products.filter(p => p.category === filter);

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="pt-10 pb-32 px-6 md:px-12 max-w-7xl mx-auto">
      <div className="text-center mb-16">
        <h1 className="text-5xl font-serif font-bold mb-6 text-[#4A4036]">Our Collection</h1>
        <div className="flex flex-wrap justify-center gap-4">
          {categories.map(cat => (
            <button 
              key={cat} onClick={() => setFilter(cat)}
              className={`px-6 py-2 rounded-full text-sm font-medium transition-all ${filter === cat ? 'bg-[#4A4036] text-white shadow-md' : 'bg-white text-[#7A6A53] hover:bg-[#f4eee1]'}`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>
      
      <div className="grid md:grid-cols-3 lg:grid-cols-4 gap-8">
        <AnimatePresence>
          {filteredProducts.map((product, i) => (
            <ProductCard key={product.id} product={product} index={i} setView={setView} setActiveProduct={setActiveProduct} />
          ))}
        </AnimatePresence>
      </div>
    </motion.div>
  );
}

function ProductDetailView({ product, setView, addToCart }) {
  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="pt-10 pb-32 px-6 md:px-12 max-w-7xl mx-auto">
      <button onClick={() => setView('shop')} className="flex items-center text-[#7A6A53] hover:text-[#D4AF37] mb-8 transition-colors">
        <ArrowLeft size={20} className="mr-2" /> Back to Shop
      </button>

      <div className="grid md:grid-cols-2 gap-16">
        <div className="aspect-[4/5] rounded-3xl overflow-hidden shadow-2xl relative">
          <img src={product.image} alt={product.name} className="w-full h-full object-cover" />
        </div>

        <div className="flex flex-col justify-center">
          <p className="text-[#D4AF37] uppercase tracking-widest font-medium mb-4">{product.category}</p>
          <h1 className="text-4xl md:text-5xl font-serif font-bold text-[#4A4036] mb-4">{product.name}</h1>
          <p className="text-3xl font-medium text-[#4A4036] mb-8">{formatPrice(product.price)}</p>
          <p className="text-lg text-[#7A6A53] leading-relaxed mb-10">{product.description}</p>
          
          <button 
            onClick={() => addToCart(product)}
            className="bg-[#4A4036] text-white py-4 rounded-full font-medium tracking-wide hover:bg-[#D4AF37] transition-colors shadow-lg flex justify-center items-center max-w-sm"
          >
            <ShoppingBag size={20} className="mr-2" /> Add to Cart
          </button>
        </div>
      </div>
    </motion.div>
  );
}

function CartView({ cart, removeFromCart, setView, user }) {
  const total = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="pt-10 pb-32 px-6 md:px-12 max-w-5xl mx-auto">
      <h1 className="text-4xl font-serif font-bold text-[#4A4036] mb-10">Your Cart</h1>
      
      {cart.length === 0 ? (
        <div className="text-center py-20 bg-white rounded-3xl shadow-sm border border-[#f4eee1]">
          <ShoppingBag size={64} className="mx-auto text-[#D4AF37] mb-6 opacity-50" />
          <h2 className="text-2xl font-serif text-[#4A4036] mb-4">Your cart is empty</h2>
          <button onClick={() => setView('shop')} className="px-8 py-3 bg-[#4A4036] text-white rounded-full hover:bg-[#D4AF37] transition-colors">
            Continue Shopping
          </button>
        </div>
      ) : (
        <div className="grid md:grid-cols-3 gap-12">
          <div className="md:col-span-2 space-y-6">
            {cart.map(item => (
              <div key={item.id} className="flex items-center gap-6 p-4 bg-white rounded-2xl shadow-sm border border-[#f4eee1]">
                <img src={item.image} alt={item.name} className="w-24 h-24 object-cover rounded-xl" />
                <div className="flex-1">
                  <h3 className="font-serif font-bold text-lg text-[#4A4036]">{item.name}</h3>
                  <p className="text-[#7A6A53] text-sm mb-2">Qty: {item.quantity}</p>
                  <p className="font-medium text-[#D4AF37]">{formatPrice(item.price)}</p>
                </div>
                <button onClick={() => removeFromCart(item.id)} className="p-2 text-gray-400 hover:text-red-500 transition-colors">
                  <Trash2 size={20} />
                </button>
              </div>
            ))}
          </div>
          
          <div className="bg-white p-8 rounded-3xl shadow-sm border border-[#f4eee1] h-fit">
            <h3 className="text-xl font-serif font-bold text-[#4A4036] mb-6">Order Summary</h3>
            <div className="flex justify-between mb-4 text-[#7A6A53]">
              <span>Subtotal</span>
              <span>{formatPrice(total)}</span>
            </div>
            <div className="flex justify-between mb-4 text-[#7A6A53]">
              <span>Shipping</span>
              <span>{total >= 999 ? 'FREE (Above ₹999)' : 'Calculated next'}</span>
            </div>
            <div className="border-t border-[#f4eee1] pt-4 mb-8 flex justify-between font-bold text-xl text-[#4A4036]">
              <span>Estimated Total</span>
              <span>{formatPrice(total >= 999 ? total : total + 99)}</span>
            </div>
            <button 
              onClick={() => {
                if (user) {
                  setView('checkout');
                } else {
                  alert("Please login or register to continue to checkout.");
                  setView('customer-login');
                }
              }}
              className="w-full bg-[#4A4036] text-white py-4 rounded-full font-medium hover:bg-[#D4AF37] transition-colors shadow-lg"
            >
              Proceed to Checkout
            </button>
          </div>
        </div>
      )}
    </motion.div>
  );
}

function CheckoutView({ cart, settings, user, setView, setCart }) {
  const [step, setStep] = useState(1); 
  const [formData, setFormData] = useState({ name: user?.name || '', phone: '', email: user?.email || '', address: '', city: '', state: '', pin: '' });
  const [paymentData, setPaymentData] = useState({ transactionId: '', screenshotBase64: '' });
  const [submitting, setSubmitting] = useState(false);
  
  const subtotal = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
  const shippingFee = calculateShipping(subtotal, formData.state);
  const total = subtotal + shippingFee;

  const handleFileChange = async (e) => {
    const file = e.target.files[0];
    if (file) {
      try {
        const base64 = await resizeImage(file);
        setPaymentData({ ...paymentData, screenshotBase64: base64 });
      } catch (err) {
        alert("Error processing image.");
      }
    }
  };

  const submitOrder = async () => {
    if (!paymentData.screenshotBase64) return alert("Please upload the payment screenshot.");
    setSubmitting(true);
    
    try {
      const order = {
        customer: formData,
        items: cart,
        subtotal,
        shippingFee,
        total,
        payment: {
          transactionId: paymentData.transactionId,
          screenshot: paymentData.screenshotBase64,
          status: 'Pending'
        },
        createdAt: serverTimestamp(),
        status: 'Processing'
      };

      const ordersRef = collection(db, 'artifacts', appId, 'public', 'data', 'orders');
      await addDoc(ordersRef, order);
      
      alert("Order placed successfully!");
      setCart([]);
      setView('home');
    } catch (err) {
      console.error(err);
      alert("Error placing order.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="pt-10 pb-32 px-6 md:px-12 max-w-4xl mx-auto">
      <h1 className="text-4xl font-serif font-bold text-[#4A4036] mb-10 text-center">Checkout</h1>
      
      <div className="bg-white rounded-3xl shadow-xl overflow-hidden">
        {step === 1 ? (
          <div className="p-8 md:p-12">
            <h2 className="text-2xl font-serif text-[#4A4036] mb-6 border-b pb-4">Shipping Details</h2>
            <div className="grid md:grid-cols-2 gap-6">
              <input type="text" placeholder="Full Name" required className="w-full p-4 bg-[#FDFBF7] border border-[#E5D3B3] rounded-xl" value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} />
              <input type="tel" placeholder="Phone Number" required className="w-full p-4 bg-[#FDFBF7] border border-[#E5D3B3] rounded-xl" value={formData.phone} onChange={e => setFormData({...formData, phone: e.target.value})} />
              <input type="email" placeholder="Email Address" required className="w-full p-4 bg-[#FDFBF7] border border-[#E5D3B3] rounded-xl" value={formData.email} onChange={e => setFormData({...formData, email: e.target.value})} />
              <input type="text" placeholder="PIN Code" required className="w-full p-4 bg-[#FDFBF7] border border-[#E5D3B3] rounded-xl" value={formData.pin} onChange={e => setFormData({...formData, pin: e.target.value})} />
              <div className="md:col-span-2">
                <textarea placeholder="Complete Address" rows="3" required className="w-full p-4 bg-[#FDFBF7] border border-[#E5D3B3] rounded-xl" value={formData.address} onChange={e => setFormData({...formData, address: e.target.value})}></textarea>
              </div>
              <input type="text" placeholder="City" required className="w-full p-4 bg-[#FDFBF7] border border-[#E5D3B3] rounded-xl" value={formData.city} onChange={e => setFormData({...formData, city: e.target.value})} />
              <input type="text" placeholder="State (e.g. Delhi, Haryana)" required className="w-full p-4 bg-[#FDFBF7] border border-[#E5D3B3] rounded-xl" value={formData.state} onChange={e => setFormData({...formData, state: e.target.value})} />
            </div>

            <div className="mt-8 p-4 bg-[#FDFBF7] rounded-xl border border-[#E5D3B3]">
              <p className="text-sm text-[#4A4036]"><strong>Shipping Info:</strong> {subtotal >= 999 ? '🎉 Free Shipping applied (Order above ₹999)' : 'Standard shipping calculated based on your state.'}</p>
            </div>

            <button onClick={() => {
              if(!formData.name || !formData.phone || !formData.address || !formData.state) return alert("Please fill required fields including State.");
              setStep(2);
            }} className="mt-8 w-full bg-[#4A4036] text-white py-4 rounded-full font-medium hover:bg-[#D4AF37] transition-colors">
              Continue to Payment
            </button>
          </div>
        ) : (
          <div className="p-8 md:p-12 bg-[#FDFBF7]">
            <h2 className="text-2xl font-serif text-[#4A4036] mb-6 text-center">Manual UPI Payment</h2>
            <div className="bg-white p-8 rounded-2xl shadow-sm border border-[#E5D3B3] text-center max-w-md mx-auto">
              <p className="text-[#7A6A53] mb-2">Subtotal: {formatPrice(subtotal)}</p>
              <p className="text-[#7A6A53] mb-2">Shipping ({subtotal >= 999 ? 'FREE' : formData.state}): {formatPrice(shippingFee)}</p>
              <p className="text-xs text-green-600 font-semibold mb-4">{subtotal >= 999 ? 'Free shipping unlocked!' : 'Shop for ₹' + (999 - subtotal) + ' more to get FREE shipping!'}</p>
              
              <p className="text-sm text-[#7A6A53]">Total Amount to Pay:</p>
              <p className="text-4xl font-bold text-[#D4AF37] mb-6">{formatPrice(total)}</p>
              
              {settings.upiQrUrl && (
                <div className="mb-6 flex justify-center">
                  <img src={settings.upiQrUrl} alt="UPI QR Code" className="w-48 h-48 border-4 border-[#E5D3B3] rounded-xl p-2 bg-white object-contain" />
                </div>
              )}
              
              <p className="text-lg font-medium text-[#4A4036] mb-2">UPI ID: <span className="font-bold">{settings.upiId}</span></p>
              
              <div className="space-y-4 text-left mt-6">
                <div>
                  <label className="block text-sm font-medium text-[#4A4036] mb-1">Transaction ID</label>
                  <input type="text" placeholder="e.g. 1234567890" className="w-full p-3 border border-[#E5D3B3] rounded-lg" value={paymentData.transactionId} onChange={e => setPaymentData({...paymentData, transactionId: e.target.value})} />
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#4A4036] mb-1">Upload Payment Screenshot *</label>
                  <input type="file" accept="image/*" onChange={handleFileChange} className="w-full p-2 border rounded-lg bg-white" />
                </div>
              </div>

              <button onClick={submitOrder} disabled={submitting} className="mt-8 w-full bg-[#D4AF37] text-white py-4 rounded-full font-medium shadow-lg hover:bg-[#b38b22]">
                {submitting ? 'Processing...' : 'Submit Order'}
              </button>
            </div>
          </div>
        )}
      </div>
    </motion.div>
  );
}

function CustomerLoginView({ setView, onLogin }) {
  const [isRegistering, setIsRegistering] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!email || !password) return alert("Please fill all fields.");
    onLogin(email, name);
  };

  return (
    <div className="flex items-center justify-center min-h-[60vh] px-6 pt-10">
      <form onSubmit={handleSubmit} className="bg-white p-8 md:p-12 rounded-3xl shadow-xl max-w-md w-full border border-[#f4eee1]">
        <div className="text-center mb-8">
          <h2 className="text-3xl font-serif font-bold text-[#4A4036] mb-2">{isRegistering ? 'Create Account' : 'Customer Login'}</h2>
          <p className="text-[#7A6A53]">Please {isRegistering ? 'register' : 'login'} to continue.</p>
        </div>
        {isRegistering && (
          <input type="text" placeholder="Your Name" required className="w-full p-4 mb-4 bg-[#FDFBF7] border border-[#E5D3B3] rounded-xl" value={name} onChange={e=>setName(e.target.value)} />
        )}
        <input type="email" placeholder="Email Address" required className="w-full p-4 mb-4 bg-[#FDFBF7] border border-[#E5D3B3] rounded-xl" value={email} onChange={e=>setEmail(e.target.value)} />
        <input type="password" placeholder="Password (min 6 chars)" required minLength="6" className="w-full p-4 mb-6 bg-[#FDFBF7] border border-[#E5D3B3] rounded-xl" value={password} onChange={e=>setPassword(e.target.value)} />
        
        <button type="submit" className="w-full bg-[#D4AF37] text-white py-4 rounded-full font-bold hover:bg-[#b38b22]">
          {isRegistering ? 'Sign Up' : 'Sign In'}
        </button>
        
        <div className="text-center mt-6">
          <button type="button" onClick={() => setIsRegistering(!isRegistering)} className="text-[#7A6A53] hover:text-[#4A4036] text-sm">
            {isRegistering ? 'Already have an account? Sign In' : "Don't have an account? Sign Up"}
          </button>
        </div>
      </form>
    </div>
  );
}

function AdminDashboard({ products, settings, user, setView }) {
  const [activeTab, setActiveTab] = useState('orders');
  const [orders, setOrders] = useState([]);
  const [editingProduct, setEditingProduct] = useState(null);
  const [settingsForm, setSettingsForm] = useState(settings);
  const [newCategory, setNewCategory] = useState('');

  useEffect(() => {
    const ordersRef = collection(db, 'artifacts', appId, 'public', 'data', 'orders');
    const unsub = onSnapshot(ordersRef, (snapshot) => {
      const orderData = snapshot.docs.map(d => ({ id: d.id, ...d.data() })).sort((a,b) => (b.createdAt?.toMillis() || 0) - (a.createdAt?.toMillis() || 0));
      setOrders(orderData);
    }, (err) => console.error(err));
    return () => unsub();
  }, []);

  const updateOrderStatus = async (orderId, status) => {
    await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'orders', orderId), { 'payment.status': status });
  };

  const handleProductSave = async (e) => {
    e.preventDefault();
    const isNew = !editingProduct.id;
    const prodData = { ...editingProduct, price: Number(editingProduct.price) };
    const prodRef = isNew 
      ? doc(collection(db, 'artifacts', appId, 'public', 'data', 'products')) 
      : doc(db, 'artifacts', appId, 'public', 'data', 'products', editingProduct.id);
    
    if (isNew) prodData.id = prodRef.id;
    await setDoc(prodRef, prodData, { merge: true });
    setEditingProduct(null);
  };

  const handleDeleteProduct = async (id) => {
    if(confirm("Are you sure?")) {
      await deleteDoc(doc(db, 'artifacts', appId, 'public', 'data', 'products', id));
    }
  };

  const handleAddCategory = () => {
    if (!newCategory.trim()) return;
    const currentCategories = settingsForm.categories || ['Dream Catchers', 'Home Decor', 'Wall Decor'];
    if (currentCategories.includes(newCategory.trim())) {
      alert("Category already exists!");
      return;
    }
    const updatedCategories = [...currentCategories, newCategory.trim()];
    setSettingsForm({...settingsForm, categories: updatedCategories});
    setNewCategory('');
  };

  const handleRemoveCategory = (catToRemove) => {
    const currentCategories = settingsForm.categories || ['Dream Catchers', 'Home Decor', 'Wall Decor'];
    const updatedCategories = currentCategories.filter(c => c !== catToRemove);
    setSettingsForm({...settingsForm, categories: updatedCategories});
  };

  const handleSettingsSave = async (e) => {
    e.preventDefault();
    const settingsRef = doc(db, 'artifacts', appId, 'public', 'data', 'settings', 'global-v10');
    await setDoc(settingsRef, settingsForm, { merge: true });
    alert("Website settings, categories, logo, and QR code updated successfully!");
  };

  return (
    <div className="max-w-7xl mx-auto px-6 py-10">
      <div className="flex justify-between items-center mb-8">
        <h1 className="text-3xl font-serif font-bold text-[#4A4036]">Super Admin Dashboard</h1>
        <button onClick={() => setView('home')} className="flex items-center text-red-500 hover:text-red-700">
          <LogOut size={20} className="mr-2" /> Exit Admin
        </button>
      </div>

      <div className="flex gap-4 mb-8">
        {['orders', 'products', 'settings'].map(tab => (
          <button 
            key={tab} onClick={() => setActiveTab(tab)}
            className={`px-6 py-2 rounded-full capitalize font-medium ${activeTab === tab ? 'bg-[#4A4036] text-white' : 'bg-white text-[#7A6A53] shadow-sm'}`}
          >
            {tab}
          </button>
        ))}
      </div>

      <div className="bg-white rounded-3xl shadow-sm border border-[#E5D3B3] p-8">
        {activeTab === 'orders' && (
          <div>
            <h2 className="text-xl font-bold mb-6">Recent Orders</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="border-b border-[#f4eee1] text-[#7A6A53]">
                    <th className="pb-3">Customer</th>
                    <th className="pb-3">Items</th>
                    <th className="pb-3">Amount</th>
                    <th className="pb-3">Status</th>
                    <th className="pb-3">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.map(order => (
                    <tr key={order.id} className="border-b border-[#f4eee1]">
                      <td className="py-4">
                        <p className="font-medium text-[#4A4036]">{order.customer.name}</p>
                        <p className="text-xs text-gray-500">{order.customer.phone}</p>
                      </td>
                      <td className="py-4 text-sm">{order.items.map(i=>i.name).join(', ')}</td>
                      <td className="py-4 font-medium">{formatPrice(order.total)}</td>
                      <td className="py-4">
                        <span className={`px-3 py-1 rounded-full text-xs font-bold ${order.payment.status === 'Verified' ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-700'}`}>
                          {order.payment.status}
                        </span>
                      </td>
                      <td className="py-4 flex gap-2">
                         {order.payment.screenshot && (
                           <button onClick={()=>window.open(order.payment.screenshot)} className="px-3 py-1 bg-blue-100 text-blue-700 rounded text-xs">View SS</button>
                         )}
                         <button onClick={()=>updateOrderStatus(order.id, 'Verified')} className="px-3 py-1 bg-green-100 text-green-700 rounded text-xs">Verify</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'products' && (
          <div>
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-xl font-bold">Manage Products</h2>
              <button onClick={() => setEditingProduct({ name: '', price: 0, category: settings.categories?.[0] || 'Dream Catchers', description: '', image: '', status: 'In Stock' })} className="bg-[#D4AF37] text-white px-4 py-2 rounded">
                <Plus size={16} className="inline mr-2" /> Add Product
              </button>
            </div>
            
            {editingProduct && (
              <form onSubmit={handleProductSave} className="bg-[#FDFBF7] p-6 rounded-xl border border-[#E5D3B3] mb-8">
                <h3 className="font-bold mb-4">{editingProduct.id ? 'Edit' : 'New'} Product</h3>
                <div className="grid md:grid-cols-2 gap-4 mb-4">
                  <input required placeholder="Name" className="p-2 border rounded" value={editingProduct.name} onChange={e=>setEditingProduct({...editingProduct, name: e.target.value})} />
                  <input required type="number" placeholder="Price" className="p-2 border rounded" value={editingProduct.price} onChange={e=>setEditingProduct({...editingProduct, price: e.target.value})} />
                  <select className="p-2 border rounded" value={editingProduct.category} onChange={e=>setEditingProduct({...editingProduct, category: e.target.value})}>
                    {(settings.categories || ['Dream Catchers', 'Home Decor', 'Wall Decor']).map(c => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                  <input required placeholder="Image Path (e.g. /products/wall-decor.png)" className="p-2 border rounded" value={editingProduct.image} onChange={e=>setEditingProduct({...editingProduct, image: e.target.value})} />
                  <div className="md:col-span-2">
                    <textarea required placeholder="Description" className="w-full p-2 border rounded" value={editingProduct.description} onChange={e=>setEditingProduct({...editingProduct, description: e.target.value})} />
                  </div>
                </div>
                <button type="submit" className="bg-green-600 text-white px-4 py-2 rounded mr-2">Save</button>
                <button type="button" onClick={() => setEditingProduct(null)} className="bg-gray-400 text-white px-4 py-2 rounded">Cancel</button>
              </form>
            )}

            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
              {products.map(p => (
                <div key={p.id} className="border p-4 rounded-xl flex items-center gap-4">
                  <img src={p.image} className="w-16 h-16 object-cover rounded" />
                  <div className="flex-1">
                    <h4 className="font-bold">{p.name}</h4>
                    <p className="text-sm text-gray-500">{formatPrice(p.price)}</p>
                  </div>
                  <button onClick={() => setEditingProduct(p)} className="p-2 text-blue-500"><Edit size={18}/></button>
                  <button onClick={() => handleDeleteProduct(p.id)} className="p-2 text-red-500"><Trash2 size={18}/></button>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'settings' && (
          <form onSubmit={handleSettingsSave} className="max-w-xl space-y-6">
            <h2 className="text-xl font-bold">Store & Branding Settings</h2>
            
            <div>
              <label className="block text-sm font-medium mb-1">Logo Image URL / Path</label>
              <input type="text" className="w-full p-3 border rounded-xl" value={settingsForm.logoUrl} onChange={e => setSettingsForm({...settingsForm, logoUrl: e.target.value})} />
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">UPI QR Code Image URL / Path</label>
              <input type="text" className="w-full p-3 border rounded-xl" value={settingsForm.upiQrUrl} onChange={e => setSettingsForm({...settingsForm, upiQrUrl: e.target.value})} />
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">UPI ID</label>
              <input type="text" className="w-full p-3 border rounded-xl" value={settingsForm.upiId} onChange={e => setSettingsForm({...settingsForm, upiId: e.target.value})} />
            </div>

            <div>
              <label className="block text-sm font-medium mb-2">Manage Categories</label>
              <div className="flex gap-2 mb-4">
                <input type="text" placeholder="New Category Name" className="flex-1 p-3 border rounded-xl" value={newCategory} onChange={e => setNewCategory(e.target.value)} />
                <button type="button" onClick={handleAddCategory} className="bg-[#4A4036] text-white px-6 py-3 rounded-xl">Add</button>
              </div>
              <div className="flex flex-wrap gap-2">
                {(settingsForm.categories || ['Dream Catchers', 'Home Decor', 'Wall Decor']).map(cat => (
                  <span key={cat} className="bg-[#f4eee1] px-4 py-2 rounded-full text-sm font-medium flex items-center gap-2">
                    {cat}
                    <button type="button" onClick={() => handleRemoveCategory(cat)} className="text-red-500 font-bold">&times;</button>
                  </span>
                ))}
              </div>
            </div>

            <button type="submit" className="bg-[#4A4036] text-white px-8 py-3 rounded-full font-medium hover:bg-[#D4AF37] transition-colors">
              Save Settings
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

function Footer({ setView, settings, isAdmin }) {
  return (
    <footer className="bg-[#4A4036] text-[#FDFBF7] pt-25 pb-10 px-6 md:px-12 border-t border-[#D4AF37]/20">
      <div className="max-w-7xl mx-auto grid md:grid-cols-4 gap-12 mb-16">
        <div className="md:col-span-1">
          <h2 className="text-2xl font-serif font-bold text-[#D4AF37] md:text-3xl mb-6">Golden Hand</h2>
          <p className="opacity-80 text-sm leading-relaxed mb-6">
            Handmade with love. Crafted for every home. Free shipping on orders above ₹999.
          </p>
        </div>
      </div>
      <div className="max-w-7xl mx-auto border-t border-white/10 pt-8 flex justify-between items-center text-xs opacity-60">
        <p>&copy; {new Date().getFullYear()} Golden Hand. All rights reserved.</p>
      </div>
    </footer>
  );
}