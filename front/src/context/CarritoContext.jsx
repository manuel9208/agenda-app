import { createContext, useContext, useState, useEffect } from 'react';

const CarritoContext = createContext();
const STORAGE_KEY = 'agenda_carrito';

function cargarCarritoInicial() {
  try {
    const guardado = localStorage.getItem(STORAGE_KEY);
    if (!guardado) return { sucursalId: null, items: [] };
    const parsed = JSON.parse(guardado);
    return { sucursalId: parsed.sucursalId ?? null, items: Array.isArray(parsed.items) ? parsed.items : [] };
  } catch {
    return { sucursalId: null, items: [] };
  }
}

export function CarritoProvider({ children }) {
  const [carrito, setCarrito] = useState(cargarCarritoInicial);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(carrito));
  }, [carrito]);

  // Un pedido pertenece a UNA sola sucursal. Si el producto que se agrega
  // es de una sucursal distinta a la que ya tiene el carrito, se vacía
  // primero (nunca se mezclan productos de dos sucursales).
  function agregarProducto(producto, sucursalId) {
    setCarrito((prev) => {
      const mismaSucursal = prev.sucursalId === null || prev.sucursalId === sucursalId;
      const itemsBase = mismaSucursal ? prev.items : [];

      const existente = itemsBase.find((i) => i.producto_id === producto.id);
      let nuevosItems;
      if (existente) {
        const nuevaCantidad = Math.min(existente.cantidad + 1, producto.stock ?? 999);
        nuevosItems = itemsBase.map((i) =>
          i.producto_id === producto.id ? { ...i, cantidad: nuevaCantidad } : i
        );
      } else {
        nuevosItems = [
          ...itemsBase,
          {
            producto_id: producto.id,
            nombre: producto.nombre,
            precio: Number(producto.precio),
            imagen_url: producto.imagen_url || null,
            stock: producto.stock,
            cantidad: 1,
          },
        ];
      }

      return { sucursalId, items: nuevosItems };
    });
  }

  function cambiarCantidad(producto_id, cantidad) {
    setCarrito((prev) => ({
      ...prev,
      items: prev.items.map((i) =>
        i.producto_id === producto_id
          ? { ...i, cantidad: Math.max(1, Math.min(cantidad, i.stock ?? 999)) }
          : i
      ),
    }));
  }

  function quitarProducto(producto_id) {
    setCarrito((prev) => ({
      ...prev,
      items: prev.items.filter((i) => i.producto_id !== producto_id),
    }));
  }

  function vaciarCarrito() {
    setCarrito({ sucursalId: null, items: [] });
  }

  const cantidadTotal = carrito.items.reduce((sum, i) => sum + i.cantidad, 0);
  const totalPrecio = carrito.items.reduce((sum, i) => sum + i.cantidad * i.precio, 0);

  return (
    <CarritoContext.Provider
      value={{
        sucursalId: carrito.sucursalId,
        items: carrito.items,
        agregarProducto,
        cambiarCantidad,
        quitarProducto,
        vaciarCarrito,
        cantidadTotal,
        totalPrecio,
      }}
    >
      {children}
    </CarritoContext.Provider>
  );
}

export const useCarrito = () => useContext(CarritoContext);