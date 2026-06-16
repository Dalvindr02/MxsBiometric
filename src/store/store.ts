import AsyncStorage from '@react-native-async-storage/async-storage';
import {combineReducers, configureStore} from '@reduxjs/toolkit';
import {persistReducer, persistStore} from 'redux-persist';
import attendanceReducer from './attendanceSlice';
import deviceReducer from './deviceSlice';
import syncReducer from './syncSlice';

const rootReducer = combineReducers({
  device: deviceReducer,
  sync: syncReducer,
  attendance: attendanceReducer,
});

const persistConfig = {
  key: 'mxs-biometric',
  storage: AsyncStorage,
  whitelist: ['device', 'sync'],
};

export const store = configureStore({
  reducer: persistReducer(persistConfig, rootReducer),
  middleware: getDefaultMiddleware =>
    getDefaultMiddleware({
      serializableCheck: false,
    }),
});

export const persistor = persistStore(store);
export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
