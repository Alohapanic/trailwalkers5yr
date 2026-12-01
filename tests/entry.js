import {initializeApp} from 'firebase/app';
import {getFirestore as gf, connectFirestoreEmulator} from 'firebase/firestore';
export {initializeApp};
export const getFirestore=(app)=>{const d=gf(app);try{connectFirestoreEmulator(d,'127.0.0.1',8080)}catch(e){}return d};
export {collection,doc,onSnapshot,addDoc,setDoc,updateDoc,deleteDoc} from 'firebase/firestore';
