import { queryOptions } from '@tanstack/react-query';
import {
  getMyReservations,
  getResourceReservations,
  getResources,
  getUsers,
  previewSeries,
} from './client';
import type { ReservationScope, ResourceType, SeriesRuleInput } from './types';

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

export const myReservationsQuery = (scope: ReservationScope) =>
  queryOptions({
    queryKey: [...reservationsKey, 'mine', scope],
    queryFn: () => getMyReservations(scope),
  });

export const seriesPreviewQuery = (rule: SeriesRuleInput) =>
  queryOptions({
    queryKey: [...reservationsKey, 'series-preview', rule],
    queryFn: () => previewSeries(rule),
  });
