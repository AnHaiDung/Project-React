import { createSlice, type PayloadAction} from '@reduxjs/toolkit';
const PERSIST_KEY = 'auth_user';

interface UserState {
  user: {
    id?: number;
    fullname?: string;
    email?: string;
    password?: string;
    phone?: string;
    gender?: boolean;
    status?: boolean;
  } | null;
}

const savedUser = (() => {
  try {
    return JSON.parse(localStorage.getItem(PERSIST_KEY) || 'null');
  } catch {
    return null;
  }
})();

const initialState: UserState = {
  user: savedUser, 
};

const userSlice = createSlice({
  name: 'user',
  initialState,
  reducers: {
    setUser: (state, action: PayloadAction<UserState['user']>) => {
      state.user = action.payload; 
    },
    clearUser: (state) => {
      state.user = null; 
    },
  },
});

export const { setUser, clearUser } = userSlice.actions;
export default userSlice.reducer;