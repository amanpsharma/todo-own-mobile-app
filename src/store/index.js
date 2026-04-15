import { configureStore } from '@reduxjs/toolkit';
import todosReducer    from './slices/todosSlice';
import uiReducer       from './slices/uiSlice';
import sharesReducer   from './slices/sharesSlice';
import activityReducer from './slices/activitySlice';

export const store = configureStore({
  reducer: {
    todos:    todosReducer,
    ui:       uiReducer,
    shares:   sharesReducer,
    activity: activityReducer,
  },
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: {
        ignoredActions: ['persist/PERSIST', 'persist/REHYDRATE'],
      },
    }),
});
