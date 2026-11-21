import { useTrackLobbyDevice } from '@/lobbies/useTrackLobbyDevice'

export function LobbyDeviceTracker({ lobbyId }: { lobbyId?: string }) {
  useTrackLobbyDevice(lobbyId)
  return null
}
