import React from 'react';
import './VevItem.css';

import { useUsersContext } from '../../contexts/usersContext';
import { useVevContext } from '../../contexts/vevContext';
import { useAuthContext } from '../../contexts/authContext';

interface vevItemProps {
    vev: IVev;
    className?: string;
}

const VevItem: React.FC<vevItemProps> = ({vev, className}) => {
    const { getUserById } = useUsersContext();
    const { setSelectedVev } = useVevContext();
    const { currentUser } = useAuthContext();

    const challenger = getUserById(vev.challengerId);
    const challenged = getUserById(vev.challengedId);
    const isOwn = currentUser && (currentUser.id === vev.challengerId || currentUser.id === vev.challengedId);

    return (
        <button type="button" className={`vev-item ${isOwn ? 'vev-item-own' : ''} ${className || ''}`} onClick={() => setSelectedVev(vev)}>
            <span className='vev-cell name' data-label="Utmanare">{challenger.username}{isOwn && <span className="own-badge">Ditt vev</span>}</span>
            <span className='vev-cell name' data-label="Utmanad">{challenged.username}</span>
            <span className='vev-cell vev-date' data-label="Datum">{new Date(vev.date).toLocaleDateString('sv-SE', { year: 'numeric', month: '2-digit', day: '2-digit' })}</span>
        </button>
    )}


export default VevItem;