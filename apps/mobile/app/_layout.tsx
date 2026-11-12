import React from 'react';
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';

export default function AppLayout() {
  return (
    <>
      <StatusBar style="light" backgroundColor="#102D24" />
      <Tabs
        screenOptions={{
          headerStyle: {
            backgroundColor: '#102D24', // CricketMitra Deep Emerald
            elevation: 4,
            shadowOpacity: 0.3,
          },
          headerTintColor: '#F4B942', // CricketMitra Warm Gold
          headerTitleStyle: {
            fontWeight: '900',
            fontSize: 18,
          },
          tabBarStyle: {
            backgroundColor: '#102D24',
            borderTopColor: '#16A36A',
            borderTopWidth: 1,
            height: 62,
            paddingBottom: 8,
            paddingTop: 6,
          },
          tabBarActiveTintColor: '#F4B942',
          tabBarInactiveTintColor: '#A7D4C3',
          tabBarLabelStyle: {
            fontSize: 11,
            fontWeight: '700',
          },
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: 'Home',
            headerTitle: 'CricketMitra',
            tabBarIcon: ({ color, size, focused }) => (
              <Ionicons
                name={focused ? 'home' : 'home-outline'}
                size={size}
                color={color}
              />
            ),
          }}
        />
        <Tabs.Screen
          name="tournaments"
          options={{
            title: 'Tournaments',
            headerTitle: 'Tournaments',
            tabBarIcon: ({ color, size, focused }) => (
              <Ionicons
                name={focused ? 'trophy' : 'trophy-outline'}
                size={size}
                color={color}
              />
            ),
          }}
        />
        <Tabs.Screen
          name="live"
          options={{
            title: 'Live',
            headerTitle: 'Live Scorecards',
            tabBarIcon: ({ color, size, focused }) => (
              <Ionicons
                name={focused ? 'radio' : 'radio-outline'}
                size={size}
                color={color}
              />
            ),
          }}
        />
        <Tabs.Screen
          name="rankings"
          options={{
            title: 'Top 10',
            headerTitle: 'Grassroots Leaderboards',
            tabBarIcon: ({ color, size, focused }) => (
              <Ionicons
                name={focused ? 'podium' : 'podium-outline'}
                size={size}
                color={color}
              />
            ),
          }}
        />
        <Tabs.Screen
          name="profile"
          options={{
            title: 'Profile',
            headerTitle: 'CricketMitra Pass & ID',
            tabBarIcon: ({ color, size, focused }) => (
              <Ionicons
                name={focused ? 'person-circle' : 'person-circle-outline'}
                size={size}
                color={color}
              />
            ),
          }}
        />
        <Tabs.Screen
          name="scorer"
          options={{
            href: null,
            title: 'Scorer Console',
            headerTitle: 'Ground Scorer Console',
          }}
        />
        <Tabs.Screen
          name="players"
          options={{
            href: null,
            title: 'Player Records',
            headerTitle: 'Player Career Analytics',
          }}
        />
      </Tabs>
    </>
  );
}
