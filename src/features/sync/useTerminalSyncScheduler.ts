import React from 'react';
import {AppState} from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import {useAppDispatch, useAppSelector} from '../../store/hooks';
import {runFullSync} from '../../store/syncSlice';

const FIVE_MINUTES_MS = 5 * 60 * 1000;

export const useTerminalSyncScheduler = () => {
  const dispatch = useAppDispatch();
  const isRegistered = useAppSelector(state => state.device.isRegistered);

  React.useEffect(() => {
    if (!isRegistered) {
      return undefined;
    }

    dispatch(runFullSync());
    const interval = setInterval(() => dispatch(runFullSync()), FIVE_MINUTES_MS);
    const appStateSubscription = AppState.addEventListener('change', state => {
      if (state === 'active') {
        dispatch(runFullSync());
      }
    });
    const netInfoUnsubscribe = NetInfo.addEventListener(state => {
      if (state.isConnected && state.isInternetReachable !== false) {
        dispatch(runFullSync());
      }
    });

    return () => {
      clearInterval(interval);
      appStateSubscription.remove();
      netInfoUnsubscribe();
    };
  }, [dispatch, isRegistered]);
};
