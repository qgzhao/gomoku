import { io, Socket } from 'socket.io-client'
import { ref } from 'vue'

let socket: Socket | null = null

export const isConnected = ref(false)

export function getSocket(): Socket {
  if (!socket) throw new Error('Socket not initialized')
  return socket
}

export function initSocket(token: string): Socket {
  if (socket?.connected) return socket

  socket = io('/', {
    auth: { token },
    transports: ['websocket'],
    reconnection: true,
    reconnectionAttempts: 5,
    reconnectionDelay: 1000,
  })

  socket.on('connect',    () => { isConnected.value = true;  console.log('Socket connected') })
  socket.on('disconnect', () => { isConnected.value = false; console.log('Socket disconnected') })

  return socket
}

export function disconnectSocket() {
  socket?.disconnect()
  socket = null
  isConnected.value = false
}
