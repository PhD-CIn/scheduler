import { useMutation, useQueryClient } from '@tanstack/react-query';
import { createReservation } from './api/client';
import { reservationsKey } from './api/queries';
import { ApiError } from './api/types';

export function useBooking(clearSelection: () => void) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createReservation,
    onSuccess: () => clearSelection(),
    onError: (error) => {
      if (isConflict(error)) clearSelection();
    },
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: reservationsKey }),
  });
}

export function isConflict(error: Error) {
  return error instanceof ApiError && error.statusCode === 409;
}
