import { queryOptions } from '@tanstack/react-query';
import {
  getMyReservations,
  getResourceReservations,
  getResources,
  getUsers,
  searchRooms,
} from './client';
import type { ReservationScope, ResourceType } from './types';

export const usersQuery = queryOptions({
  queryKey: ['users'],
  queryFn: getUsers,
});

export const resourcesQuery = (type?: ResourceType) =>
  queryOptions({
    queryKey: ['resources', type ?? 'ALL'],
    queryFn: () => getResources(type),
  });

export const reservationsKey = ['reservations'];

export const resourceReservationsQuery = (resourceId: string, date: string) =>
  queryOptions({
    queryKey: [...reservationsKey, 'resource', resourceId, date],
    queryFn: () => getResourceReservations(resourceId, date),
  });

export const roomSearchQuery = (
  people: number,
  duration: number,
  date: string,
) =>
  queryOptions({
    queryKey: [...reservationsKey, 'room-search', people, duration, date],
    queryFn: () => searchRooms({ people, duration, date }),
  });

export const myReservationsQuery = (scope: ReservationScope) =>
  queryOptions({
    queryKey: [...reservationsKey, 'mine', scope],
    queryFn: () => getMyReservations(scope),
  });
