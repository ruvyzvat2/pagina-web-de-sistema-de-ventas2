-- schema.sql — Estructura de la base de datos para el Sistema de Ventas
-- Ejecutar: mysql -u root -p < schema.sql

-- Crear la base de datos
CREATE DATABASE IF NOT EXISTS online_market;
USE online_market;

-- Tabla de usuarios (empleados/administradores)
CREATE TABLE users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(100) UNIQUE NOT NULL,
  password VARCHAR(255) NOT NULL,
  role ENUM('admin', 'employee') DEFAULT 'employee',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Tabla de categorías de productos
CREATE TABLE categories (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(50) NOT NULL UNIQUE,
  description TEXT
);

-- Tabla de productos
CREATE TABLE products (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  description TEXT,
  price DECIMAL(10,2) NOT NULL,
  category_id INT,
  stock INT DEFAULT 0,
  image VARCHAR(255),
  supplier VARCHAR(100),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL
);

-- Tabla de clientes
CREATE TABLE clients (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  company VARCHAR(100),
  email VARCHAR(100) UNIQUE,
  phone VARCHAR(20),
  segment VARCHAR(50),
  joined DATE,
  status ENUM('Activo', 'Inactivo') DEFAULT 'Activo',
  address TEXT,
  purchases INT DEFAULT 0,
  total_spent DECIMAL(10,2) DEFAULT 0.00,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Tabla de proveedores
CREATE TABLE suppliers (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  contact VARCHAR(100),
  phone VARCHAR(20),
  email VARCHAR(100),
  category VARCHAR(100),
  country VARCHAR(50),
  rating DECIMAL(2,1),
  lead_time VARCHAR(20),
  address TEXT,
  products INT DEFAULT 0,
  last_order DATE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Tabla de órdenes (ventas)
CREATE TABLE orders (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT,
  total DECIMAL(10,2) NOT NULL,
  status ENUM('pending', 'completed', 'cancelled') DEFAULT 'completed',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
);

-- Tabla de items de orden
CREATE TABLE order_items (
  id INT AUTO_INCREMENT PRIMARY KEY,
  order_id INT,
  product_id INT,
  quantity INT NOT NULL,
  price DECIMAL(10,2) NOT NULL,
  FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
  FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL
);

-- Tabla de pagos
CREATE TABLE payments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  order_id INT,
  payment_method ENUM('efectivo', 'tarjeta', 'transferencia') NOT NULL,
  amount DECIMAL(10,2) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
);

-- Tabla de sesiones (para JWT)
CREATE TABLE sessions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT,
  token VARCHAR(500) NOT NULL,
  expires_at TIMESTAMP NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Tabla de carrito (opcional, para carritos persistentes)
CREATE TABLE cart (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT,
  product_id INT,
  quantity INT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
);

-- Insertar datos de ejemplo

-- Usuarios
INSERT INTO users (name, email, password, role) VALUES
('Administrador', 'admin@email.com', '$2b$10$example.hash.here', 'admin'),
('Empleado', 'empleado@email.com', '$2b$10$example.hash.here', 'employee');

-- Categorías
INSERT INTO categories (name, description) VALUES
('Procesadores', 'CPUs para computadoras'),
('Tarjetas Gráficas', 'GPUs NVIDIA y AMD'),
('Placas Base', 'Motherboards'),
('Memorias RAM', 'Módulos DDR4/DDR5'),
('SSD NVMe', 'Almacenamiento rápido'),
('Discos Duros', 'HDD tradicionales'),
('Fuentes de Poder', 'PSUs'),
('Gabinetes', 'Cases para PC'),
('Monitores', 'Pantallas'),
('Laptops', 'Computadoras portátiles'),
('Periféricos', 'Teclados, ratones, etc.'),
('Red y Conectividad', 'Routers, switches'),
('Accesorios', 'Cables, adaptadores');

-- Productos (ejemplos)
INSERT INTO products (name, price, category_id, stock, supplier) VALUES
('Intel Core i5-14600K', 329.00, 1, 15, 'TechSource'),
('NVIDIA RTX 4060 Ti', 399.00, 2, 10, 'TechSource'),
('Corsair Vengeance DDR5 32GB', 139.00, 4, 20, 'MemoryHub'),
('Samsung 980 Pro 1TB', 149.00, 5, 12, 'TechSource'),
('Corsair RM750x', 119.00, 7, 8, 'GigaPower'),
('NZXT H510', 79.00, 8, 25, 'CaseMaster'),
('LG UltraGear 27"', 279.00, 9, 5, 'DisplayWorks'),
('Dell XPS 15', 1699.00, 10, 3, 'LaptopPro'),
('Logitech G502', 69.00, 11, 30, 'AudioLine'),
('TP-Link Archer AX50', 139.00, 12, 18, 'RedConnect');

-- Clientes
INSERT INTO clients (name, company, email, phone, segment, joined, status, address, purchases, total_spent) VALUES
('Carlos Méndez', 'PC GAMER MX', 'carlos.mendez@pcgamer.mx', '55 1234 5678', 'Gaming', '2024-01-12', 'Activo', 'Av. Reforma 123, CDMX', 15, 45000.00),
('Ana López', 'Soluciones IT', 'ana.lopez@solucionesit.com', '55 9876 5432', 'Empresarial', '2024-03-05', 'Activo', 'Calle Juárez 456, Guadalajara', 8, 32000.00),
('Mario Ramírez', 'Freelance Tech', 'mario.ramirez@freelance.com', '55 5522 1199', 'Freelancer', '2024-04-21', 'Activo', 'Blvd. Díaz Ordaz 789, Monterrey', 12, 28000.00),
('Laura Torres', 'Creative Studio', 'laura.torres@creative.studio', '55 3344 6677', 'Diseño', '2024-05-17', 'Activo', 'Paseo de la Reforma 1010, CDMX', 6, 18000.00),
('Eduardo Sánchez', 'Oficina Viñedo', 'eduardo.sanchez@oficinav.com', '55 7765 3344', 'Retail', '2024-06-30', 'Activo', 'Av. Universidad 2020, Puebla', 10, 25000.00);

-- Proveedores
INSERT INTO suppliers (name, contact, phone, email, category, country, rating, lead_time, address, products, last_order) VALUES
('TechSource', 'Juliana Torres', '55 8765 4321', 'ventas@techsource.com', 'Hardware', 'México', 4.9, '24-48h', 'Av. Insurgentes 500, CDMX', 120, '2024-08-05'),
('LaptopPro', 'Ricardo Vela', '55 2233 4455', 'contacto@laptoppro.com', 'Laptops', 'México', 4.8, '48-72h', 'Calle Juárez 200, Guadalajara', 85, '2024-07-12'),
('AudioLine', 'Marina Suárez', '55 5544 9988', 'hola@audioline.mx', 'Periféricos', 'México', 4.7, '24-48h', 'Blvd. Díaz Ordaz 300, Monterrey', 65, '2024-07-20'),
('RedConnect', 'Fernando Díaz', '55 1122 3344', 'pedidos@redconnect.com', 'Red y conectividad', 'México', 4.6, '24-48h', 'Paseo de la Reforma 400, CDMX', 50, '2024-08-15'),
('GigaPower', 'Lucía Martínez', '55 6677 8899', 'support@gigapower.com', 'Fuentes', 'México', 4.8, '48-72h', 'Av. Universidad 600, Puebla', 40, '2024-07-28');</content>
<parameter name="filePath">c:\Users\IK\Desktop\aqui\pag\schema.sql