import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';

class MobileErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error?.message || 'Unexpected error' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <View
          style={{
            flex: 1,
            backgroundColor: '#102D24',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 24,
          }}
        >
          <Text style={{ color: '#F4B942', fontSize: 20, fontWeight: '900', marginBottom: 8 }}>
            CricketMitra
          </Text>
          <Text style={{ color: '#E2E8F0', fontSize: 13, textAlign: 'center', marginBottom: 20 }}>
            {this.state.message}
          </Text>
          <TouchableOpacity
            onPress={() => this.setState({ hasError: false, message: '' })}
            style={{
              backgroundColor: '#16A36A',
              paddingHorizontal: 20,
              paddingVertical: 10,
              borderRadius: 12,
            }}
          >
            <Text style={{ color: '#FFFFFF', fontWeight: '800' }}>Reload App</Text>
          </TouchableOpacity>
        </View>
      );
    }
    return this.props.children;
  }
}

export default function AppLayout() {
  return (
    <MobileErrorBoundary>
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
    </MobileErrorBoundary>
  );
}
