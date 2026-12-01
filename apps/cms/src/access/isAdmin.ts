import type { Access } from 'payload'
import { authenticated } from './authenticated'

export const isAdmin: Access = ({ req }) => authenticated({ req })
